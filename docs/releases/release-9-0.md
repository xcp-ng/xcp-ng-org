---
sidebar_position: 0
---

# XCP-ng 9.0 Alpha

This is the first alpha release of XCP-ng 9.0, after the prototype snapshots we shared earlier. It's made for you to see where we're going and to test it, not for production. Read the [Temporary limitations](#temporary-limitations-of-the-alpha-release) section before installing, since some features you might rely on in 8.3 aren't there yet.

[Download the installation ISO](https://mirrors.xcp-ng.org/isos/9.0/xcp-ng-9.0-alpha.iso?https=1). There's no net-install ISO for now.

Its SHA256 checksum is `494ccc027a6390432597c85964a16f3b2a9f5f6b1d9eb12fc9f9d28dd582179e`. The [checksum file](https://updates.xcp-ng.org/isos/9.0/SHA256SUMS) is [signed](https://updates.xcp-ng.org/isos/9.0/SHA256SUMS.asc) with the new XCP-ng 9 key, which isn't the same as the 8.3 one: [RPM-GPG-KEY-xcpng9](https://xcp-ng.org/RPM-GPG-KEY-xcpng9), fingerprint `23AC FB8E 249D A55F 1B9F 1465 E5F6 13B9 B501 96FC`. To check the ISO, put these four files in the same directory: the ISO, `SHA256SUMS`, `SHA256SUMS.asc` and `RPM-GPG-KEY-xcpng9`. Then run the commands below, and check that the fingerprint shown by the first one matches the one above:

```
gpg --show-keys RPM-GPG-KEY-xcpng9
gpg --import RPM-GPG-KEY-xcpng9
gpg --verify SHA256SUMS.asc SHA256SUMS
sha256sum -c SHA256SUMS
```

## Release information {#release-information}

- Alpha release, published on 2026-12-18.
- Base of the control domain (dom0): AlmaLinux 10.
- Xen version: 4.21.2 + patches.
- Linux kernel version in dom0: 6.12, maintained by us. It starts from Oracle's Unbreakable Enterprise Kernel 8 (UEK, a 6.12 LTS kernel), with XenServer's dom0 patches, plus our own patches and configuration.
- XAPI version: 26.19.
- QEMU version: 10.1 (8.3: 4.2.1).
- Open vSwitch version: 3.4 (8.3: 2.17).
- UEFI firmware for VMs: EDK2 from 2026 (8.3: 2022).
- Not supported in production.

The installer and the installed host show 8.99 as the version (in Xen Orchestra, XO Lite, `xe` and `/etc/os-release`), while the boot menu says 9.0 Alpha. That's expected for a pre-release: the version will be 9.0 from the final release on.

## Not for production {#not-for-production}

This alpha is only a preview: it's not supported, and it must not be used in production. For production, XCP-ng 8.3 LTS remains the release to use.

### Security {#security}

The security of this alpha isn't at the level of 8.3 yet:

- We haven't finished bringing in all the security fixes that 8.3 already has, so this alpha lacks some of them. We'll bring them in on a best-effort basis, and unlike for 8.3, we won't publish an update for each security advisory as it comes out. The final release will have all the fixes.
- Hosts can't use Secure Boot yet.

On the other hand, hosts are more locked down by default than in 8.3: SSH is off while XAPI responds, and only HTTPS is accepted (see [More restricted appliance](#more-restricted-appliance-ssh-disabled-https-enforced)).

## What's new and changes {#whats-new-and-changes}

### A new platform {#a-new-platform}

XCP-ng 9.0 is built on AlmaLinux 10. We take the base system from AlmaLinux, but we maintain our own versions of all the packages that make XCP-ng what it is: Xen, XAPI, QEMU, the Linux kernel and its drivers, the storage stack, and more. XCP-ng 9.0 isn't based on XenServer 9, but we still share several components with it, starting with XAPI, which we co-maintain.

For you, the change of base shows first in package management: `dnf` replaces `yum`. The sections below describe the other visible changes: tools no longer installed by default, network interface names and logs.

### Better hardware support {#better-hardware-support}

With Xen 4.21 and Linux 6.12, XCP-ng 9.0 handles recent hardware better, and also improves support for hardware that 8.3 already handled: drivers from a much more recent kernel come with many bug fixes and performance improvements. There's one exception for now: QLogic FastLinQ adapters (see [Temporary limitations](#temporary-limitations-of-the-alpha-release)).

Until 8.3, XCP-ng relied on XenServer's hardware compatibility list. 9.0 isn't based on XenServer, so that list doesn't apply to it, and we're only starting to build our own. Your reports can help a lot (see [Feedback](#feedback)).

### NUMA-aware VM placement by default {#numa-aware-vm-placement-by-default}

On hosts with several NUMA nodes (multi-socket servers, mostly), each VM is now placed on a single node when it fits. Its memory stays local to its vCPUs, so memory latency is lower and performance more predictable. In one test on a dual-socket Intel server, memory latency dropped by about 25 %. That's a single test on a single machine, so results will vary with your hardware and workloads. The trade-off is that one VM can't use the memory bandwidth of all sockets at once. In 8.3, this placement was available but not the default.

### Performance {#performance}

Apart from work that benefits 8.3 too, we haven't done any specific performance tuning in this release yet, but our first tests already show gains in some cases, which we'd like to confirm on more hardware:

- Some common VM operations got faster than on 8.3. On one dual-socket Intel server, starting a VM took 23 % less time, and taking a snapshot 31 % less. On one AMD EPYC server, starting a VM took 14 % less time, and taking a snapshot about 27 % less.
- Network throughput between VMs and dom0, and between VMs, is higher with several streams: 20 to 55 % more on one AMD EPYC server. With a single stream, it's about the same as on 8.3. On one dual-socket Intel server, we also saw gains, from VMs to dom0 above all, but at this stage we don't know whether they come from NUMA placement or not.

These figures come from one machine of each kind. We'll keep testing on more hardware, and we'd like to know whether you see the same on yours. More work to improve performance is in progress, for the next releases.

Some operations are slower for now, though: see the storage migration issue in [Known issues](#known-issues).

### Packages not installed by default {#packages-not-installed-by-default}

Some tools that 8.3 installed by default aren't installed anymore: `sudo`, `logrotate`, `rsyslog`, `net-tools`, `gdisk`.

### Networking {#networking}

Network interfaces get new names. In 8.3, XCP-ng named them itself: `eth0`, `eth1`, and so on. In 9.0, the names come from the predictable naming of `systemd`, as in current Linux distributions: they depend on where the network card sits in the machine, for example `eno1` for a port built into the motherboard, or `enp1s0f0` for the first port of a card in a PCI slot. You'll see these names in `xe pif-list`, Xen Orchestra and the host's console. If your scripts or settings use names such as `eth0`, adapt them.

### Log handling {#log-handling}

Logs now go to the systemd journal, instead of text files under `/var/log` as in 8.3, and you read them with `journalctl`. Most components run as systemd services (units): to see what one logged, give its unit name, for example `journalctl -u xapi` for XAPI, and `systemctl list-units --type=service` lists the units. Some components don't have a unit of their own, such as the storage layer, which XAPI runs: filter their messages on the name they log under (their syslog identifier, or tag) instead, for example `journalctl -t SM` for storage. `journalctl -F SYSLOG_IDENTIFIER` lists all the tags in use. `systemctl status <service>` also gives some information about a service failure directly.

### VM firmware {#vm-firmware}

The UEFI shell was removed from the VM firmware, following upstream EDK2, which has left it out of Secure Boot builds since 2024. This only matters if you used the shell inside VMs.

## Temporary limitations of the Alpha release {#temporary-limitations-of-the-alpha-release}

### Hardware support {#hardware-support}

Legacy BIOS boot mode isn't supported in this alpha release: hosts must boot in UEFI mode. We aim to restore BIOS boot before 9.0 is released, for older hardware where UEFI support is missing or broken. Even then, we advise UEFI boot mode whenever your hardware supports it.

The vendor driver packages of 8.3 were replaced by the drivers that come with the 6.12 kernel. Every driver of 8.3 has an equivalent there, except QLogic FastLinQ (`qede`, `qedf`, `qedi`), so hosts with these network or storage adapters can't run the alpha. We plan to add them back soon. As in 8.3, XCP-ng 9.0 will offer alternative driver packages, with other versions of some drivers, and we'll add the ones that turn out to be needed: tell us which ones you need, in [the XCP-ng 9 alpha thread](https://xcp-ng.org/forum/topic/12627/the-xcp-ng-9-alpha-thread).

Experimental ARM support is planned, but isn't included yet. RISC-V isn't planned, though who knows, we might make a build at some point, just to play with it.

### Updates and upgrades {#updates-and-upgrades}

Upgrading from 8.3 isn't supported yet in this alpha. XCP-ng 9.0 will support upgrading from 8.3.

`dnf update` from the earlier 9.0 prototype snapshots isn't supported: install this alpha from the ISO.

This alpha will receive updates from our mirrors, which you can install with `dnf update` or from Xen Orchestra. We want you to test them, so from now on we'll pay attention to what each update does to an existing host. When installing an update won't give the same result as a fresh install, we'll say so, and what to do: run a few commands, upgrade with a newer 9.0 ISO, or reinstall. That's best effort for pre-releases, though. We're focusing on building a sane base for 9.0, and we won't add support for setups left by earlier pre-releases, so a later pre-release may require a reinstall. Moving from this alpha, or any later pre-release, to the final 9.0 release will require a fresh install anyway. Testing updates now still helps us get them right for 9.0.

Don't be surprised by the size of the first update. For purely technical reasons, due to how our build system numbers packages, a lot of them will be updated. Most will have the same content as on the ISO, only with a slightly different version number.

### Moving VMs from 8.3 {#moving-vms-from-8-3}

You can live migrate VMs from an 8.3 host to a 9.0 host, as long as the CPU of the 9.0 host offers at least the features the VM saw on 8.3 (otherwise, you'll get the usual CPU incompatibility error). Windows VMs will keep their vTPM and Secure Boot state.

Live migration only works from 8.3 to 9, as between any two major versions. To move a VM back to 8.3, use Xen Orchestra's warm migration, which copies the VM while it runs, then restarts it once on the destination. It has worked well in the past, but we can't guarantee it will always succeed. In any case, don't move an important VM without a copy of it that can run on, or be restored to, the pool it came from.

### Delayed features {#delayed-features}

Not available yet in this alpha release:

- IPv6 for host management
- Host Secure Boot
- High availability (HA)
- LINSTOR (XOSTOR), CephFS and ZFS storage
- SMAPIv3 storage
- vGPU
- Encrypted SDN tunnels (IPsec)

The storage types above still appear in the list of SR types, and you can try to create an SR with them, but it will fail. XFS isn't one of them: as in 8.3, an XFS SR needs `xfsprogs` to be installed first.

### Known issues {#known-issues}

- `xen-cmdline` hasn't been adapted to the way 9.0 generates its boot menu, so don't use it. Options set with it aren't applied, and it scrambles the non-default boot entries. For the same reason, hiding a PCI device from dom0 for passthrough, from `xe` or Xen Orchestra, doesn't work. Workaround: put Xen options in `XS__XEN_SHARED` and dom0 kernel options in `XS__KERNEL_CORE`, in `/etc/grub.d/xs_settings`, then run `update-grub` and reboot (`update-grub` also repairs a boot menu that `xen-cmdline` has scrambled). The procedures in our documentation that use `xen-cmdline`, such as changing the dom0 memory, don't apply to 9.0 yet.
- Nested virtualization isn't supported on XCP-ng 9.0 hosts for now. Upstream Xen is reworking it, to move from the previous support, which had many bugs, to a stable one, and that work is still in progress.
- Remote syslog is broken for now.
- XAPI reports the NTP configuration as "Custom" with no server, although time is synchronized (with AlmaLinux's NTP servers by default).
- AlmaLinux's own kernel packages are available in the base repository, so installing some packages, such as `kernel-modules-extra`, also installs an AlmaLinux kernel in dom0. Don't install other kernels.
- When you install on software RAID, the installer waits for the mirror to be fully synchronized before finishing, which can take a long time on large hard drives. The current 8.3 installer does the same.
- The Linux guest tools on the guest tools ISO that comes with 9.0 can't be installed on CentOS 7, RHEL 7 and other guests of that generation.
- Storage migration is much slower with VHD disks. Moving a VHD disk to another SR, live or not, or migrating a VM with its disks to another host, takes several times longer than on 8.3. In one test on a pair of small Intel servers, a VM with 30 GiB of disks took about 7 minutes to migrate live between hosts, compared with 1.5 minutes on 8.3. With qcow2 disks, the same VM took a bit over 2 minutes on the same servers. We're looking into it. Meanwhile, if you test migrations, prefer qcow2 for new disks (see the [QCOW2 FAQ](../storage/qcow2_faq.md)). Note that a migrated disk will be converted to the format the destination SR prefers, VHD by default. To keep qcow2, add `image-format:<vdi-uuid>=qcow2` to `xe vm-migrate`, or `dest-img-format=qcow2` to `xe vdi-pool-migrate`.
- If a VM's disk was grown after the VM was cloned or snapshotted, its backups and exports are full-size: every delta backup transfers the whole disk instead of the changes, and full backups and XVA or VHD exports are much larger than they should be. 8.3 isn't affected.
- `xe-backup-metadata` keeps only the latest copy of the pool database, instead of the last 12 copies as in 8.3. The VM metadata it saves is still kept in 12 versions.
- Machine check and memory errors aren't logged.
- Re-creating an XFS local SR on a disk that already held one fails with "Logical Volume creation error". Wipe the disk first (`wipefs -a`).

## Deprecations and removals {#deprecations-and-removals}

### More restricted appliance (SSH disabled, HTTPS enforced) {#more-restricted-appliance-ssh-disabled-https-enforced}

By default, SSH is now off while XAPI responds: it's turned on by itself only if XAPI stops responding (`ssh-auto-mode`, with `xapi-ssh-monitor.service`).

To enable SSH on a host, open XO Lite in a web browser (`https://<host address>`), click the "…" button next to the host in the tree on the left, and choose "Enable SSH". XO Lite 0.28.1, included in this release, added this action, and shows the SSH status in the host's dashboard and "System" tab.

In the host's console, xsconsole offers the same choices under "Remote Service Configuration" > "Enable/Disable/Auto Remote Shell", plus disabling SSH completely, emergency access included.

You can also run `xe host-enable-ssh` in the host's console if you have direct access to it, or from another machine, with `xe` used as a remote client (the usual `-s`, `-u` and `-pw` options).

SSH will then stay on until you disable it. "Disable SSH", in the same XO Lite menu, will put the host back in the default mode described above, so that you can still repair the host if XAPI stops responding. In that mode, SSH also accepts connections for a short time at each boot, until XAPI has started.

HTTP access is disabled by default, with port 80 no longer open in the firewall: the new commandment is _Thou shalt use HTTPS_. In 8.3, port 80 is open by default (you can close it by setting `https-only=true` on the pool).

### Deprecated SR types {#deprecated-sr-types}

These SR types are deprecated and will be removed: largeblock (no longer needed, since our qcow2 disks support 4K native drives), MooseFS and GlusterFS.

### Linux bridge network backend {#linux-bridge-network-backend}

The Linux bridge network backend was removed: Open vSwitch is the only one for now. We haven't decided yet whether the Linux bridge will come back.

### FCoE {#fcoe}

FCoE support has been disabled, and will likely be removed before 9.0 is released.

### netdata {#netdata}

netdata isn't included in dom0 anymore. Future monitoring integrations will go through Xen Orchestra's API, not through an agent running in dom0.

### Removed hardware support {#removed-hardware-support}

On x86 platforms, XCP-ng 9.0 requires a CPU that supports the x86-64-v2 microarchitecture level (8.3 only required x86-64-v1). This effectively removes only AMD K10: other x86-64-v1 CPUs were already not supported in 8.3 for other reasons.

Intel processors without VMX Unrestricted Guest support (the original Nehalem, the generation before Westmere) are only supported on a best-effort basis.

In practice, you need:

- Intel Westmere processors or newer (except some early Pentium/Celeron), the original Nehalem only on a best-effort basis
- AMD Bulldozer processors or newer
- for this alpha release, UEFI firmware (see [Temporary limitations](#temporary-limitations-of-the-alpha-release))

See https://en.wikipedia.org/wiki/X86-64#Microarchitecture_levels for more details.

## Feedback {#feedback}

This alpha is here to be tested, so tell us how it goes, what works as well as what doesn't.

### Hardware {#hardware}

We'd like to hear about as many machines as possible, including the ones where everything works: they tell us which hardware is covered. Report each machine in the [xcp-hardware-compat](https://github.com/xcp-ng/xcp-hardware-compat) repository on GitHub, one issue per machine, with what works and what doesn't.

The issue template asks for a small archive made by our hardware report script. Run it on the machine, as root if you can, since it then gets a few more details:

```
curl -fsSLO https://raw.githubusercontent.com/xcp-ng/xcp-hardware-compat/master/xcpng-hwreport.sh
sh xcpng-hwreport.sh
```

It runs on XCP-ng and on any Linux distribution, so if XCP-ng doesn't install or doesn't boot on a machine, run the script from a live USB of any distribution on the same machine. It takes a few seconds and writes an archive (`.tar.gz`, or `.zip`) to the current directory. It collects a summary of the machine (model, firmware, boot mode, CPU, memory and, on XCP-ng, the Xen and kernel packages), the PCI devices and their drivers, the network and storage devices, the kernel log and, on XCP-ng, the Xen information, the Xen log and the list of packages. It leaves out or replaces serial numbers, UUIDs, asset tags, MAC and IP addresses, WWNs and the hostname, only reads, installs nothing and makes no network connection. Logs can still hold other details, so look at the files before you attach the archive.

When something fails, the error messages you see matter as much as the hardware details: tell us at which step it failed and what the screen showed. If the installer could boot, you can usually do better than a photo of the screen: see [Installation and upgrade troubleshooting](../troubleshooting/installation-upgrade.md#during-installation-or-upgrade) for its shell, its full log and SSH access during the installation. If the installer fails, switch to its shell with Alt+Right and run the script from a USB stick before you reboot: it then adds the installer log to the archive. A photo is fine if there's no alternative.

### Everything else {#everything-else}

For other problems and questions, use [the XCP-ng 9 alpha thread](https://xcp-ng.org/forum/topic/12627/the-xcp-ng-9-alpha-thread) on our forum.
