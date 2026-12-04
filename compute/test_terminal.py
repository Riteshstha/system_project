import unittest
import os
import pty
import terminal

class TerminalPolicy(unittest.TestCase):
    def test_resize_bounds(self):
        master, slave = pty.openpty()
        try:
            terminal.resize(slave, 24, 80)
            with self.assertRaises(ValueError):
                terminal.resize(slave, 1000, 80)
        finally:
            os.close(master); os.close(slave)

    def test_missing_session(self):
        self.assertEqual(terminal.exchange('test', 'cid', {'owner':'a'*64,'terminal':'poll','rows':24,'cols':80}, '/unused'), {'closed':True,'output':''})

    def test_invalid_owner(self):
        with self.assertRaises(ValueError):
            terminal.exchange('test', 'cid', {'owner':'bad','terminal':'open'}, '/unused')

if __name__ == '__main__': unittest.main()
