# Operator supplies an approved, digest-pinned base image at build time.
ARG BASE_IMAGE
FROM ${BASE_IMAGE}
USER root
RUN set -eu; \
    test -x /bin/bash; test -x /usr/bin/timeout; test -x /bin/sleep; \
    if getent passwd 1000 >/dev/null; then \
        account="$(getent passwd 1000 | cut -d: -f1)"; \
        test "$(id -g "$account")" = 1000; \
        usermod -d /workspace -s /bin/bash "$account"; \
    else \
        if ! getent group 1000 >/dev/null; then groupadd -g 1000 lab; fi; \
        useradd -u 1000 -g 1000 -d /workspace -s /bin/bash lab; \
    fi; \
    mkdir -p /workspace; chown 1000:1000 /workspace
ENV HOME=/workspace
USER 1000:1000
WORKDIR /workspace
