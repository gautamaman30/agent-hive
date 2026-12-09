---
name: container-image-builds
description: "Use when packaging an application and its runtime dependencies in a buildable container image."
---

# Container image builds

## Procedure

### When to use

Use when packaging an application and its runtime dependencies in a buildable container image.

### Steps

1. Pin the intended base and build dependencies and document the update process. Separate build tools and test fixtures from the final runtime stage.

2. Copy only required runtime artifacts and define the working directory, entry point, and writable paths explicitly. Install production-only dependencies where applicable.

3. Run as the intended unprivileged identity and keep build credentials in the build system's secret mount. Publish immutable image identifiers for deployment.

### Common pitfalls

- Copying the build context broadly can include local credentials or large caches. Use explicit copies and an aligned ignore file.

- Native libraries can differ between build and runtime bases. Exercise the final image on each supported target architecture.

## Verification

- Build and run the final image with the expected read-only and writable paths. Verify startup, a representative request, and graceful shutdown.

- Inspect image contents and history for unintended sources and credentials, and compare image size and build time against the previous image.
