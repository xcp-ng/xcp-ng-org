---
sidebar_position: 4
---

# QCOW2 FAQ

## What’s QCOW2? {#whats-qcow2}

QCOW2 is the name of a virtual disk image format coming from the open source QEMU project. Unlike the VHD disk image format, historically used by XCP-ng, QCOW2 is not limited to 2040 GiB (just under 2 TiB) per disk.

## Quick summary {#quick-summary}

For those who will only read this.

- Support for QCOW2 was added to XCP-ng on 2026-05-05 via its regular updates.
- Supports disks up to 16,381 GiB, and more in the future.
- Supported on almost all existing SR types (except `linstor` and `smb`).
- Not needed to create a new SR to create QCOW2 disks. A SR can have QCOW2 and VHD co-existing.
- VHD stays the default for now, a QCOW2 disk will automatically be created when asking for the creation of a VDI bigger than 2040GiB.

## Glossary {#glossary}

- VDI: Virtual Disk Image. This is a VM’s disk, seen from the hypervisor.
- SR: Storage Repository. Storage space managed by XCP-ng to store VDIs.
- image format: there exist several formats to store a VM disk’s data. VHD, QCOW2 and VMDK are all such image formats. Historically, XCP-ng only supported the VHD image format (as well as raw data, which means no image format). It now supports a new image format in addition to VHD: QCOW2.

## About image formats {#about-image-formats}

Before entering the FAQ itself, let's talk about image formats.

`vhd` and `qcow2` are image formats.

By default, SR types which support QCOW2 use `vhd,qcow2` as their preferred image formats. This means that they'll first try to create VHD VDIs, and only create QCOW2 VDIs when you ask for a disk size which is bigger than what VHD can support.

Other possible values, set at SR creation or by re-creating their PBDs, are:
* `qcow2,vhd`: will always prefer QCOW2, unless you specifically ask for VHD
* `qcow2`: will only create QCOW2 VDIs
* `vhd`: will only create VHD VDIs

### Configure a new SR's preferred-image-formats

Configuring the preferred image format for new SRs can be done in Xen Orchestra’s SR creation form.

You can also add the parameter at the SR creation on the command line with `xe`.

Example:

<Terminal shell title="root@xcp-ng-host — Configure a new SR's…">{`
xe sr-create name-label="test-lvmsr" type=lvm device-config:device=/dev/nvme1n1 device-config:preferred-image-formats=qcow2
`}</Terminal>

### Configure an existing SR's preferred-image-formats

As said above, by default, an existing SR has `vhd,qcow2` as its preferred image formats. This is our recommended default at the moment.

To tell an existing SR that it must prefer the `qcow2` image format for new disks, it is necessary to unplug, destroy, recreate and re-plug its PBD with the added parameter in the device-config: see [How to modify an existing SR connection](storage.md#how-to-modify-an-existing-sr-connection).

In order to unplug the PBD, any VMs with a VDI on the SR will have to be stopped, or the VDI moved temporarily to another SR.

This operation will not affect the contents of the SR. The PBD object represents the connection to the SR, not its contents.


## FAQ {#faq}

Now let's enter the FAQ itself.

### What SR types support QCOW2?

XCP-ng supports a variety of storage types (SR types), and our engineers added support for the QCOW2 image format to most existing SR types: EXT, NFS, LVM, LVMoISCSI, LVMoHBA, …

However, QCOW2 is **not supported on LinstorSR** (XOSTOR) nor on SMBSR (VDI stored in Samba shares, not recommended anyway).

### No large disks on XOSTOR?

The current version of XOSTOR is built on a technical stack (SMAPIv1) which makes it very challenging and not advisable to add support for a new image format such as QCOW2.

Our plan is to add support for large disks in a future iteration of XOSTOR, built on the next stack (SMAPIv3).

### Must I create new SRs to create large disks?

Not necessarily. Existing SRs whose type supports QCOW2 can manage both VHD and QCOW2 at the same time. See below how to manage image formats on SRs.

### What’s the maximum disk size for a VDI?

The current limit is set to 16,381 GiB. It's currently the maximum that can fit on an EXT SR, and we set this limit for all SR types to allow migration between SRs. We will raise it progressively in the future.

It's also the maximum disk size that we test routinely before releasing updates.

We’ll be able to go up to 64 TiB before meeting a new technical limit related to live migration support.

The theoretical maximum is even higher. We’re not limited by the image format anymore.

### How to create a QCOW2 VDI

Xen Orchestra hasn’t added yet the possibility to choose the image format at the VDI creation.

However, if you try to create a VDI bigger than 2040 GiB on a SR without any preferred image formats configuration, or if the preferred image formats contains QCOW2, it will create a QCOW2.

This only works on SR types which support QCOW2.

Alternatively, you can specify the image format on the command line:

<Terminal shell title="root@xcp-ng-host — How to create a QCOW2 VDI">{`
xe vdi-create sr-uuid=<SR UUID> virtual-size=5TiB name-label="My QCOW2 VDI" sm-config:image-format=qcow2
`}</Terminal>

### How to know the image format used by a VDI

To know what format a VDI is in, we added a key in the VDI `sm-config` for storage drivers compatible with the QCOW2 feature, called `image-format`.
A VDI `sm-config` is data from the storage layer in the XAPI, it's used to share information directly with the storage implementation.
You can read it using `xe` with:

<Terminal shell title="root@xcp-ng-host — How to know the image format…">{`
xe vdi-param-get uuid=<VDI UUID> param-name=sm-config param-key=image-format
`}</Terminal>

The command output will tell you if the information is not available:

<Terminal title="root@xcp-ng-host — How to know the image format…">{`
xe vdi-param-get uuid=a1d1188a-5e46-499c-a2fa-4a9d79362480  param-name=sm-config param-key=image-format
Error: Key image-format not found in map
`}</Terminal>

The information may not be available for multiple reasons:
- the driver does not advertise the image format
- the version of the storage stack does not include the feature
- the VDI is missing the information

The example above was on an ISO VDI, which does not currently advertise the format.
For the VDI missing the information when the driver it is on usually provides it, it may be that it temporarily lost the information and it will be added at the next SR scan.

### Can you create a SR which only ever manages QCOW2 disks? How?

Yes, you can by setting the `preferred-image-formats` parameter to `qcow2` (and the same is true for `vhd`).

You can do so directly in the SR creation form of Xen Orchestra.

Here's also a command line example:

<Terminal shell title="root@xcp-ng-host — Can you create a SR which only…">{`
xe sr-create name-label="test-lvmsr" type=lvm device-config:device=/dev/nvme1n1 device-config:preferred-image-formats=qcow2
`}</Terminal>

### Can I create QCOW2 disks smaller than 2040 GiB? {#can-i-create-qcow2-disks-smaller-than-2-tib}

By default, a SR will create VHD for such disks, unless:
- either you configure the SR so that it only manages QCOW2 disks;
- or you create the VDI manually, via command line, by adding `sm-config:image-format=qcow2` to the `xe vdi-create` operation.

### Is QCOW2 format the default format now? Is it the best practice?

We kept VHD as the default format in order to limit the impact on production. In the future, QCOW2 will become the default image format for new disks, and VHD will be progressively deprecated.

### Can I resize my VHD VDI above 2040 GiB? {#can-i-resize-my-vhd-vdi-above-2-tib}

A disk in VHD format can’t be resized above 2040 GiB. No automatic format change is implemented.

You first need to convert the VDI to QCOW2.

### How to convert a VHD VDI into a QCOW2 VDI?

The most straightforward way at the moment is to migrate the VDI towards a SR whose preferred image format is `qcow2`, so that the VDI is automatically converted.

### What happens in storage migration scenarios?

During a storage migration from a SR to another SR, the destination format is chosen by the destination SR, following the same rules as for the creation of a new disk (this can be used to convert from one format to another). That is, the value of `preferred-image-formats` on the SR's PBD (on the master host for a shared SR) decides the destination format. The size of the VDI also plays a role: if the first preferred format is VHD but the disk is too big, then QCOW2 will be selected.

| source          | preferred-image-formats vhd | preferred-image-formats qcow2 | preferred-image-formats vhd,qcow2 | preferred-image-formats qcow2,vhd | None (will depend on system default) currently: vhd,qcow2 |
| :---            | :---                        | :---                          | :---                              | :---                              | :---                                                                                   |
| VDI \>2040 GiB  | X                           | qcow2                         | qcow2                             | qcow2                             | qcow2                                                                                  |
| VDI ≤2040 GiB   | vhd                         | qcow2                         | vhd                               | qcow2                             | vhd                                                                                    |

### Can you convert an existing SR so that it only manages QCOW2 disks? If so, and it had VHDs, what happens to them?

You can modify a SR to make it exclusively manage QCOW2 VDIs by modifying the `preferred-image-formats` parameter of the PBD’s `device-config`.

Modifying the PBD requires deleting it and recreating it with the new parameter. This implies stopping access to all VDIs of the SR on the master (you can for shared SR migrate all VMs with VDIs on other hosts in the pool and temporarily stop the PBD of the master to recreate it, the parameter only needs to be set on the PBD of the master).

If the SR had VHDs, they will continue to exist and be usable but won’t be automatically converted to QCOW2.

### What available storage space do I need on my SR for large QCOW2 disks to support snapshots?

Depending on a thin or thick allocated SR type, the answer is the same as VHD.

On a thin-allocated SR, it is almost free, just a bit of data for the metadata of a few new VDI.

For thick allocated disks, you need the space for the base copy, the snapshot and the active disk.

### Can we change the QCOW2 cluster size?

Yes, on File based SR, you can create a QCOW2 with a different cluster size with the command:

<Terminal shell title="Can we change the QCOW2 cluster size?">{`
cd /var/run/sr-mount/<SR UUID>/
qemu-img create -f qcow2 -o cluster_size=2M $(uuidgen).qcow2 10G
xe sr-scan uuid=<SR UUID> # to introduce it in the XAPI
`}</Terminal>

The `qemu-img` command prints the file name: the new VDI's UUID is the `<VDI UUID>` part of `<VDI UUID>.qcow2`.

We have not exposed the cluster size in any API call, which would allow you to create these VDIs more easily.

And migrating the VDI on another SR will make it take the default cluster size (since it's recreating a new VDI on destination).

### How to fix import issues

XAPI imposes some limitations on the layout of QCOW2 images to allow importing large disks: it can't read the whole image into memory, so it expects the tables to be at the beginning of the stream, with the clusters following them.

Some in-the-wild images don't follow this simple layout, or contain features currently not supported by XAPI (like compressed clusters or extended L2).

These can result in errors during importing, with symptoms including dom0 running out of memory, or explicit errors like this (the errors are the same when importing through Xen Orchestra):

<Terminal shell title="root@xcp-ng-host - Example of QCOW2 import errors">{`
xe vdi-import uuid=<VDI_UUID> filename=<FILENAME>.qcow2 format=qcow2
Error code: VDI_IO_ERROR
Error parameters: qcow-stream-tool: internal error, uncaught exception:
                  Failure("read_cluster_stream: can't read non-sequential clusters (last_read_cluster:6254, i: 5)")
`}</Terminal>

Unsupported features are indicated with an error like: `Failure("unknown incompatible_features set: 0x8")` (`0x10` for extended L2).

These incompatible features can be confirmed with `qemu-img info`:

<Terminal shell title="Confirm incompatible features in a QCOW2 image">{`
qemu-img info l2.qcow2 | grep extended
    extended l2: true
`}</Terminal>

Images with incompatible features can be re-converted into supported images with the following command:

<Terminal shell title="Convert a QCOW2 image to remove incompatible features">{`
qemu-img convert -f qcow2 -O qcow2 <FILENAME>.qcow2 <OUTPUT>.qcow2
`}</Terminal>

Images with mixed layouts can be converted into ones with the simple layout with the `qcow2-to-stdout.py` script.

A modified version of the script is available on xcp-ng hosts under `/opt/xensource/libexec/qcow2-to-stdout.py`, but [the script provided by QEMU](https://github.com/qemu/qemu/blob/master/scripts/qcow2-to-stdout.py) can also be used locally.

<Terminal shell title="Convert a QCOW2 image to a simple layout suitable for streaming">{`
qemu-img convert -f qcow2 -O raw <FILENAME>.qcow <FILENAME>.raw
qcow2-to-stdout.py <FILENAME>.raw > <OUTPUT>.qcow
`}</Terminal>
