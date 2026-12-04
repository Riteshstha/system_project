import json
import os
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch, Mock
import provision

KEY='ubuntu-'+'a'*24
CID='b'*64
IMAGE='sha256:'+'c'*64
REQ={'key':KEY,'os':'Ubuntu','plan':'Standard','days':30}
ENV={'CLOUD_AUTO_PROVISION':'true','CLOUD_DEDICATED_COMPUTE':'true','CLOUD_IMAGE_UBUNTU':IMAGE,'CLOUD_MAX_INSTANCES':'3','CLOUD_MAX_CPU_MILLICORES':'2500','CLOUD_MAX_MEMORY_MIB':'3072'}

class ProvisionPolicy(unittest.TestCase):
    def test_request_policy(self):
        _, key, limits=provision.request_config(REQ)
        self.assertEqual(key,KEY)
        self.assertEqual(limits,{'cpuMillicores':500,'memoryMiB':512,'workspaceMiB':128})
        for changes in [{'key':'../unsafe'},{'os':'Other'},{'plan':'Custom'},{'days':1}]:
            with self.subTest(changes=changes), self.assertRaises((ValueError,KeyError)):
                provision.request_config({**REQ,**changes})

    def test_flags_and_image(self):
        with patch.dict(os.environ,{},clear=True):
            self.assertFalse(provision.enabled())
            with self.assertRaises(ValueError): provision.image_for('ubuntu')
        with patch.dict(os.environ,ENV,clear=True):
            self.assertTrue(provision.enabled())
            self.assertEqual(provision.image_for('ubuntu'),IMAGE)

    def test_run_policy(self):
        _,_,limits=provision.request_config(REQ)
        args=provision.run_args('/usr/bin/docker',KEY,IMAGE,limits,12345)
        for flag in ['--runtime=runsc','--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--pids-limit=64','--pull=never']:
            self.assertIn(flag,args)
        self.assertEqual(args[args.index('--user')+1],'1000:1000')
        self.assertEqual(args[args.index('--hostname')+1],KEY)
        self.assertNotIn('--privileged',args)

    def test_provision_retry_and_expiry(self):
        data={'Id':CID,'Image':IMAGE,'Config':{'Labels':{'acme.cloud.key':KEY}}}
        with tempfile.TemporaryDirectory() as td, patch.dict(os.environ,ENV,clear=True):
            registry=Path(td)/'instances.json'; registry.write_text('{}')
            validate=Mock()
            with patch('provision.subprocess.check_output',return_value=CID+'\n') as run, patch('provision.inspect',return_value=data), patch('provision.subprocess.check_call'):
                first=provision.provision(REQ,registry,'docker',validate)
                self.assertEqual(provision.provision(REQ,registry,'docker',validate),first)
                self.assertEqual(run.call_count,1)
                self.assertEqual(registry.stat().st_mode & 0o777,0o600)
                entries=json.loads(registry.read_text()); entries[KEY]['expires']=int(time.time())-1
                provision.save_registry(registry,entries)
                close=Mock(); provision.expire(registry,'docker',close); close.assert_called_once_with(KEY)
                self.assertTrue(json.loads(registry.read_text())[KEY]['retired'])
                with self.assertRaises(ValueError): provision.provision(REQ,registry,'docker',validate)

    def test_capacity_rejected_before_docker(self):
        with tempfile.TemporaryDirectory() as td, patch.dict(os.environ,{**ENV,'CLOUD_MAX_CPU_MILLICORES':'250'},clear=True):
            registry=Path(td)/'instances.json'; registry.write_text('{}')
            with patch('provision.subprocess.check_output') as docker:
                with self.assertRaises(ValueError): provision.provision(REQ,registry,'docker',Mock())
                docker.assert_not_called()

if __name__=='__main__': unittest.main()
