---
title: 'VDI not detached cleanly'
---

A VM can refuse to start because one of its disks (VDIs) is still marked as attached or paused by the storage stack, even though nothing is using it anymore. This can happen when an operation that pauses the disk is interrupted, for example a backup job aborted halfway through. It was reported after aborted Veeam 13.1 backups on shared Fibre Channel storage, but the cause lies in the storage stack, not in the backup tool, so other interrupted operations can lead to the same state.

## Symptoms

- The VM fails to start with an `SR_BACKEND_FAILURE_46` error ("The VDI is not available") mentioning `VDI <UUID> not detached cleanly`.
- An alert named `failed to unpause tapdisk` may appear on the SR, stating that VMs using this tapdisk have lost access to the corresponding disk(s).
- The `sm-config` of the affected VDI still contains a `paused` key and/or a `host_OpaqueRef:...` key:

<Terminal title="console">{`
xe vdi-param-get uuid=<VDI UUID> param-name=sm-config
`}</Terminal>

## Why the usual commands fail

The `sm-config` field is managed by the storage manager (SM) and is read-only from `xe`. Commands such as `xe vdi-param-remove`, `xe vdi-disable-cbt` or `xe vdi-destroy` fail on such a VDI, and disabling Changed Block Tracking does not help: the problem is not a CBT lock.

:::danger
Do not edit the XAPI database (`/var/lib/xcp/state.db`) by hand to remove these keys, even if this procedure circulates on the forum. It is not supported, it requires stopping XAPI, and a mistake can corrupt the pool database.
:::

## Fix

1. Update the `sm` package on all hosts of the pool, to at least `sm-3.2.12-23.4.xcpng8.3`, and follow the usual update procedure.

2. Make sure the VM using the VDI is halted.

3. Run the reset script for the affected VDI:

   <Terminal title="console">{`
   /opt/xensource/sm/resetvdis.py single <VDI UUID>
   `}</Terminal>

   The script checks the host the VDI is still marked as attached to:
   - If that host no longer exists, or if the VDI is not open there anymore, the script clears the `host_...` and `paused` keys. It then prints, for example, `Cleared ... for <VDI UUID> on host ...` or `VDI <VDI UUID> is not marked as attached anywhere`.
   - If the VDI is still open on that host, the script changes nothing and prints `ERROR: VDI <VDI UUID> is still open on host ...`. In that case, do not go any further: see below.

4. Start the VM.

### If the VDI is still open on a host

This means a `tapdisk` process still holds the disk on that host. Resetting the VDI anyway can cause data corruption if the disk is really in use. Contact Vates support, or ask for help on the [forum](https://xcp-ng.org/forum), before going further.

:::danger
`resetvdis.py` accepts a `--force` option that clears the keys without checking whether the VDI is still open. The script itself warns that this may cause **data corruption** if the VDI is still attached somewhere. Only use it if you are certain the disk is not in use on any host, or under the guidance of Vates support.
:::

## After recovery

If the issue followed an interrupted backup, the next incremental backup of the VM may be inconsistent. Check with your backup tool whether a new full backup is needed.

