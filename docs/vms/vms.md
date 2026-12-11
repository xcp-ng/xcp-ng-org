---
sidebar_position: 1
toc_max_heading_level: 4
---

# Virtual Machines (VMs)

This page covers guest OS support and guest tools. The other pages of this section cover the VM operations:

* [Create and manage VMs](vm-lifecycle.md): create, clone, start/stop, delete
* [Templates](templates.md) and [Snapshots](snapshots.md)
* [VM migration](vm-migration.md) and [Import and export](import-export.md)
* [Advanced VM settings](advanced.md): boot options, vTPM, memory, time
* [Windows VMs](windows.md): creation, sysprep, in-place upgrades

## Supported guest operating systems {#supported-guest-operating-systems}

XCP-ng can run virtually any x86 operating system that works in a Xen HVM guest, far beyond any official list. In practice, three things define how well a guest is supported:

1. **A matching [template](templates.md)**: XCP-ng ships templates with the right virtual hardware defaults for all common operating systems (Windows, the major Linux families, *BSD…). For an OS with no dedicated template, start from a generic or closely related one.
2. **Guest tools availability**: PV drivers and a management agent make the difference between "it boots" and "it runs well": see the per-OS sections below.
3. **The OS's own lifecycle**: an OS abandoned by its vendor will not get fixed for guest-side issues.

If you rely on professional support, the commercially supported guest OS list is maintained on the [Vates documentation](https://docs.vates.tech/). For everything else, the [forum](https://xcp-ng.org/forum) is full of reports about less common guests.

## Guest Tools {#guest-tools}

XCP-ng needs guest tools to be installed in the VMs in order to communicate with the guest operating system. This brings better performance and is required for various features.

In short: *always install the guest tools to your VMs*.

The tools are made of two main components:
* kernel drivers for the OS
* a management agent

Linux: see [Linux Guest Tools](#linux-guest-tools) \
Windows: see [Windows Guest Tools](#windows-guest-tools) \
FreeBSD, OpenBSD and some appliances based on them: see [*BSD Guest Tools](#bsd-guest-tools)

## All VMs {#all-vms}

### Dynamic Memory

Using Dynamic Memory Control (DMC) can be a good way to reduce your memory consumption, but you have to be careful: during live migration of a VM, XCP-ng will automatically reduce the VM memory to its minimal settings and this can cause VM crash if it's not ready to function with this smaller amount of RAM.

We recommend you check your VM settings to verify if dynamic memory has been enabled.
In Xen Orchestra, the *Advanced* tab of your VM will display the memory limits, in the "VM limits" section:

![XO's memory limits with Static set to 2GiB/16GiB and Dynamic set to 16GiB/16GiB.](../../assets/img/screenshots/Dynamic_mem.png)

If dynamic min is equal to dynamic max - as displayed in the screenshot - then dynamic memory is disabled.
If dynamic min < dynamic max, then make sure your VM is able to fully function with as little RAM as defined in *dynamic min*.

### Secure Boot

How Secure Boot can be enabled in VMs is described in a [dedicated guide](../guides/guest-UEFI-Secure-Boot/).

### Use a VNC client

1. Connect to an XCP-ng server using SSH, then execute this command with the VM UUID to join:

<Terminal shell title="root@xcp-ng-host — Use a VNC client">{`
xe vm-list params=dom-id,resident-on uuid=<VM_UUID>
`}</Terminal>

For example:

<Terminal title="root@xcp-ng-host — Use a VNC client">{`
xe vm-list params=dom-id,resident-on uuid=b2632c6a-8c0c-2fcc-4f1f-5b872733f58c
resident-on ( RO)    : 888254e8-da05-4f86-ad37-979b8d6bad04
         dom-id ( RO): 2
`}</Terminal>

2. Then, check you are on the host where the VM is currently running using the host UUID:

<Terminal title="root@xcp-ng-host — Use a VNC client">{`
xe pif-list management=true params=IP host-uuid=888254e8-da05-4f86-ad37-979b8d6bad04
IP ( RO)    : 172.16.210.15
`}</Terminal>

If not, use this IP to create an SSH connection to the right host.

3. Ensure `socat` is installed and execute this command with the DOM ID got earlier and a free TCP port:

<Terminal shell title="Use a VNC client">{`
socat TCP-LISTEN:<TCP_PORT_TO_USE> UNIX-CONNECT:/var/run/xen/vnc-<DOM_ID>
`}</Terminal>

What have we done? We exposed a UNIX domain socket (which allows us to connect to the VM using VNC) directly over TCP.

4. Fine, now open a new shell, and on your local machine create an SSH tunnel with a free TCP port:

:::warning
Since the `openssh-9.9p1-33.3` package of XCP-ng 8.3, port forwarding is restricted to the host itself. Keep `localhost` (or `127.0.0.1`, `[::1]`) as the destination of the tunnel: forwards to other addresses, including the host's own IP address, are refused. See [Forwarding](../guides/openssh.md#forwarding) for details.
:::

<Terminal shell title="Use a VNC client">{`
ssh -L <LOCAL_PORT>:localhost:<REMOTE_PORT> root@<HOST_IP>
`}</Terminal>

5. Finally, start the client, for example `vncviewer`:

<Terminal shell title="Use a VNC client">{`
vncviewer localhost:<LOCAL_PORT>
`}</Terminal>

### Disk WWID

Certain applications, such as Oracle ASM, require a unique identifier for disk drives known as a WWID (World Wide Identifier). In a Linux environment, this can be achieved by utilizing the `ID_PART_ENTRY_UUID` or `ID_PART_ENTRY_NAME` variables. These identifiers can be set in the udev rules file located at `/etc/udev/rules.d/99-asm.rules`. For detailed instructions on configuring disk devices manually for Oracle ASM using WWID, refer to [this guide](https://alexzy.blogspot.com/2018/02/configuring-disk-devices-manually-for.html).


## Windows VMs {#windows-vms}

### Windows Guest Tools

Windows guests need both the device drivers and the management agent.
* The **device drivers** bring optimized I/O performance, as well as support for VM migration, suspend and power controls.
* The **management agent** brings more manageability of the VM from XCP-ng, and guest metrics reporting to the host.

#### XCP-ng vs XenServer tools

There are two sets of Windows guest tools compatible with XCP-ng: **XCP-ng Windows Guest Tools** and **Citrix XenServer VM Tools for Windows**.

We recommend using the XCP-ng Windows Guest Tools.
However, both sets of guest tools remain supported for Windows guests running on XCP-ng.

#### XCP-ng Windows Guest Tools

The XCP-ng driver package contains the drivers and guest agents for Windows VMs running on XCP-ng.
It supports the following operating systems:

- Windows 10 x64, version 1607 and later
- Windows Server 2016 x64 and later

**Download**: attach the guest tools ISO shipped with XCP-ng 8.3 to the VM (the installer is in its `Windows` folder), or download the latest ZIP or ISO from [GitHub](https://github.com/xcp-ng/win-pv-drivers/releases), which may be more recent than the copy on your host.

:::warning
As a reminder, operating systems that have reached their End of Life (EOL) are not supported by XCP-ng, nor by the XCP-ng guest tools.
However, if you still have critical workloads that require these unsupported OSes, we recommend using them without guest tools.
Note that this will cause migration and suspending of UEFI VMs to stop working.
:::

##### Prerequisite: Disable "Manage Citrix PV drivers via Windows Update"
The first step before installing XCP-ng Windows Guest Tools — before the VM creation and first start — is to make sure that Windows Update is not going to install Citrix tools automatically at first boot.
This behaviour is governed by the **Manage Citrix PV drivers via Windows Update** parameter in a VM's Advanced view. Make sure it is off, or installation of the XCP-ng Windows Guest Tools will be blocked.

Before creating the VM:
* Make sure you are not creating it from a custom template that has the "Manage Citrix PV drivers via Windows Update" option enabled.
* :warning: Do not create it from XCP-ng Center. XCP-ng Center automatically enables that option when the license allows it (and in XCP-ng the license always allows it...).

Before starting the VM:
* Check the value of "Manage Citrix PV drivers via Windows Update" in the Advanced tab of your VM in Xen Orchestra. Must be off.

If you already started the VM with the option on, then the Citrix drivers have been installed automatically. Restart from scratch or go to [Fully removing Xen PV drivers with XenClean](#fully-removing-xen-pv-drivers-with-xenclean).

Tip: you can also check the value of the parameter from the command line.

<Terminal shell title="root@xcp-ng-host — Prerequisite: Disable 'Manage…">{`
xe vm-param-get param-name=has-vendor-device uuid={VM-UUID}
`}</Terminal>

`True` means that it's active, `False` that it isn't. It needs to be `False`.

##### Install the XCP-ng tools
1. Snapshot your VM before installing.
2. Check the above prerequisite about the "Manage Citrix PV drivers via Windows Update" option.
3. Open the `Windows` folder of the guest tools ISO, or extract the downloaded ZIP (or mount the downloaded ISO) and open its `package` folder.
4. Run `XenTools-x64.msi`.
5. Follow the install wizard.

If you are upgrading from version 9.2.350, first install the `XenTools-fix-9.2.351.msp` hotfix (in the `Windows` folder of the XCP-ng 8.3 guest tools ISO, or as a separate download on the [GitHub release page](https://github.com/xcp-ng/win-pv-drivers/releases)), or the upgrade will be blocked.

#### Using the Citrix XenServer VM Tools for Windows

##### Management agent + device drivers
When using the Citrix XenServer VM Tools for Windows, the only way to get the management agent is from XenServer directly.
Get it from the [XenServer download page](https://www.xenserver.com/downloads).
The installer will install both the management agent and the device drivers.

##### Automated installation via Windows Update: device drivers alone (XenServer VM Tools only)
In Xen Orchestra, Go to the **Advanced** tab of the VM view to switch on the parameter called **Manage Citrix PV drivers via Windows Update**.\
This will install the device drivers automatically at next reboot.

:::warning
This procedure will **not** install the management agent. You will need to install it using the XenServer tools installer.
:::

The **Manage Citrix PV drivers via Windows Update** option is therefore not a complete solution if you need the guest metrics from the management agent. However, it may be a convenient way to get future driver updates if you wish so.

:::warning
If the **Manage Citrix PV drivers via Windows Update** option is enabled, the XenServer VM Tools package may defer driver installation to Windows Update instead.
Make sure to check **Install I/O Drivers Now** during tools installation if you want to explicitly update the current drivers.
:::

#### Switching from XCP-ng tools to Citrix tools, or vice versa
If your VM already has Xen PV drivers from one vendor and you wish to switch to another, perform a clean-up as described in [Fully removing Xen PV drivers with XenClean](#fully-removing-xen-pv-drivers-with-xenclean).

#### How to know if tools are already installed and working

The VM needs to be running for this test.

##### From Xen Orchestra
You can see this information in the General tab of the VM view.
* Device drivers: XO displays "Hardware virtualization with paravirtualization drivers enabled (PVHVM)" on the General tab
* Management agent: XO displays "Management agent detected" or "Management agent version \{version\} detected"

More detailed information can also be found in the Advanced tab.

##### From command line
* Device drivers: `xe vm-param-get param-name=PV-drivers-detected uuid={VM-UUID}`
* Management agent: `xe vm-param-get param-name=PV-drivers-version uuid={VM-UUID}` (ok if not empty)

#### Fully removing Xen PV drivers with XenClean

XenClean is a utility for cleanly removing Xen PV drivers and management agents of the following products:

* XCP-ng Windows Guest Tools, versions 8.2 and later
* XenServer VM Tools for Windows, versions 7.1 to 9.4
* Other Xen drivers

It is available as a standalone EXE, and is also included in the ZIP and ISO of XCP-ng Windows Guest Tools 9.0 and later, and on the XCP-ng 8.3 guest tools ISO.
[See the newest releases here.](https://github.com/xcp-ng/win-pv-drivers/releases)

:::note
Before running XenClean:

* Take a snapshot of your VM.
* You should always use the latest version of XenClean regardless of your Windows PV driver version. The same applies to XenBootFix.
* You should disable the "Manage Citrix PV drivers via Windows Update" option on your VM. Otherwise, Windows may reinstall PV drivers from Windows Update after rebooting.
* There is no need to uninstall the tools manually, as XenClean will also take care of that.
:::

To use XenClean, simply run the `XenClean.exe` program, which requires Administrator privileges. Your system will automatically reboot.

:::tip
XenClean leaves its log file at the root of the system drive.
Please provide this log file in case of uninstallation failure.
:::

### Windows Guest Tools security
This section serves as a persistent and updated reference for known guest tools vulnerabilities.

#### XSA-468 multiple Windows PV driver vulnerabilities
Original announcement: https://xcp-ng.org/blog/2025/05/27/xsa-468-windows-pv-driver-vulnerabilities

##### Summary
Multiple vulnerabilities have been discovered in all existing Xen PV drivers for Windows from all vendors (XCP-ng, XenServer, etc.) published prior to the disclosure in May 2025.

These vulnerabilities allow unprivileged users to gain system privileges inside Windows guests.

These issues have the following identifiers:

* [CVE-2025-27462](https://www.cve.org/CVERecord?id=CVE-2025-27462)
* [CVE-2025-27463](https://www.cve.org/CVERecord?id=CVE-2025-27463)
* [CVE-2025-27464](https://www.cve.org/CVERecord?id=CVE-2025-27464)

##### Am I affected?
Windows guests running vulnerable versions of Xen PV drivers are affected. Other guest OSes are not affected.

To check if you are affected, verify the version of Xen PV drivers inside every Windows VM.

:::note
Driver version numbers are independent from Xen PV tools package versions.
**Use the methods below to check the precise driver versions.**
:::

The following drivers are affected:

* *XCP-ng PV Bus*, *XCP-ng Interface* and *XCP-ng PV Console* older than 9.0.9065;
* *XenServer/Citrix PV Bus* older than 9.1.11.115; *PV Interface* older than 9.1.12.94;
* Other Xen PV drivers for Windows are also likely affected. If you are using these drivers, verify each vendor's security bulletins for more details.

You can check for this vulnerability from within the Windows VMs themselves (most precise, recommended) but also from outside the VMs, using tools we built for this purpose.

:::note
Once patched, follow these instructions to verify that your VMs are no longer vulnerable.
:::

###### Check a Windows VM for vulnerability
This is the most precise way, but needs to be done per VM.

* Verify the version numbers in Device Manager.
* Use the [mitigation script published in the XSA-468 advisory](https://xenbits.xen.org/xsa/advisory-468.html) in `-Scan` mode (will only report the vulnerability, not version numbers). See the script for documentation.

###### Detect vulnerable VMs at the pool level

This method requires the latest XCP-ng updates to be applied, in XCP-ng 8.2 and 8.3.

We developed two features to help you handle these vulnerabilities.

* A [host-side detection script](https://github.com/xcp-ng/win-pv-drivers/blob/xcp-ng-9.1/extras/detect_xsa468.py), that you can run in dom0. It will list affected Windows VMs based on their PV driver versions. See the script for documentation.
* A warning :warning: sign next to affected VMs and a `vulnerable?` filter in Xen Orchestra. These features are available in Xen Orchestra 5.107.0 (latest channel) and 5.106.4 (stable channel).

:::note
This detection depends on XAPI accurately reporting PV driver versions. Prior to the XCP-ng 8.2 and 8.3 updates released in May 2025, this was not the case. As a result, the detection tools cannot assess VMs that have not been run since the updates were applied. If no driver information is available, a warning will be displayed.
:::

:::warning
Only virtual machines (VMs) created using a Windows template—or from templates or VMs originally derived from one—can be detected by these tools. They are designed to help users identify vulnerable VMs that may have been overlooked, forgotten during patching, or restored from backups taken before vulnerability fixes were applied. These tools are not intended to serve as comprehensive detection solutions, so do not rely on them exclusively.
:::

##### How to patch my VMs?

:::warning
First, create backups and snapshot your VMs before updating.

**Users of Windows 8.1/Server 2012 R2 and older**: The latest PV drivers from XCP-ng or XenServer only support Windows 10/Server 2016 or later.
Refer to the [I can't patch now, what should I do?](#i-cant-patch-now-what-should-i-do) section for an alternative solution.
:::

If you're using **XCP-ng Windows PV Tools** 8.2.x:
1. Use [XenClean](#fully-removing-xen-pv-drivers-with-xenclean) to remove the existing drivers.
2. Install [XCP-ng Windows Guest Tools 9.0.9137 or later](https://github.com/xcp-ng/win-pv-drivers/releases) or [XenServer VM Tools 9.4.1 or later](https://www.xenserver.com/downloads).

If you're already using **XCP-ng Windows Guest Tools 9.0**, install XCP-ng driver version 9.0.9137 or later.

If you're using *XenServer Windows PV drivers*: Upgrade to *XenServer VM Tools* 9.4.1 or later.

If you have enabled the option *Manage Citrix PV drivers via Windows Update*: Install new drivers via Windows Update, or install *XenServer VM Tools* 9.4.1 or later with the option **Install I/O Drivers Now** selected.

Follow Citrix's guidance in [CTX678047](https://support.citrix.com/s/article/CTX678047-static-ip-loss-when-updating-to-vm-tools-for-windows-933-or-earlier) to avoid losing your static IP settings during an upgrade.

:::tip
Follow our guide [Updating Windows PV drivers automatically with Group Policy](/guides/winpv-update.md) to automate your driver update process.
:::

##### I can't patch now, what should I do?
We encourage you to apply the latest updates as soon as possible.

If you absolutely cannot update, apply the mitigation script provided by Vates and the Xen Project, available at https://xenbits.xen.org/xsa/advisory-468.html (Windows 10 1607/Server 2016 and later only).

For older operating systems (Windows 7 up to Windows 8.1/Server 2012 R2), use our [legacy mitigation script](https://github.com/xcp-ng/win-pv-drivers/blob/xcp-ng-9.1/extras/Install-XSA468Workaround-Win7.ps1) instead.

:::warning
- This mitigation script only covers vulnerabilities in the *Xen PV Interface* driver.
- Always run the mitigation script in Scan mode afterwards to make sure the vulnerability is effectively mitigated.
- The mitigation script will not remove the vulnerability alert from Xen Orchestra.
  Once you have ensured that the mitigation was successful, you can set the `HIDE_XSA468` VM tag in Xen Orchestra (5.107.2 and later) to hide the alert.
:::

##### How is Vates helping to fix this vulnerability?
This issue was discovered by Vates as part of our investment into upstream Xen development. Vates VMS provides multiple facilities to help users affected by the issue:

* We developed fixes for these vulnerabilities, which have been integrated upstream.
* We provided a mitigation script for those who cannot install the update.
* We have added detection logic in Xen Orchestra to alert on vulnerable Windows VMs. We also updated XCP-ng 8.2 and 8.3 so that PV driver versions are reported to Xen Orchestra for it to detect vulnerable Windows VMs. See "Am I affected?" above.
* We have developed a script that can be run in dom0 to perform the same detection, in case Xen Orchestra's detection logic is not yet available to you. See "Am I affected?" above.
* We are publishing an alert about the vulnerability inside all Xen Orchestra appliances.
* We alert about this vulnerability at the beginning of our latest newsletter.

##### Related links
* Xen Project announcement: https://xenbits.xen.org/xsa/advisory-468.html
* XenServer Security Bulletin: https://support.citrix.com/external/article/CTX692748/xenserver-and-citrix-hypervisor-security.html


### Enabling Viridian extensions

Viridian is a codename for [Hyper-V](https://learn.microsoft.com/en-us/windows-server/virtualization/hyper-v/hyper-v-overview), a native hypervisor developed by Microsoft that allows the creation of virtual machines on x86-64 systems running Windows.

Viridian extensions —referred to as "Viridian enlightenments" by Microsoft— are required for Windows OSes to work properly.

:::tip
Viridian enlightenments are enabled by default on Windows VM templates included with XCP-ng. Viridian is also enabled on V2V-migrated and Packer-created VMs if using the correct templates.

We recommend checking for Viridian enlightenments on old VMs that may not have the right defaults, or when you observe performance or reliability issues on Windows VMs.
:::

To detect whether your VM has Viridian enabled, use the following command on the host:

<Terminal shell title="root@xcp-ng-host — Detecting Viridian extensions">{`
xe vm-param-get uuid=<vm-uuid> param-name=platform
`}</Terminal>

For proper operation of Windows, the following six Viridian parameters should be set to `true`: `viridian`, `viridian_time_ref_count`, `viridian_reference_tsc`, `viridian_apic_assist`, `viridian_crash_ctl` and `viridian_stimer`.

For Windows to support more than 64 vCPUs and and operate optimally, the following four Viridian parameters should also be set to `true`: `viridian_hcall_remote_tlb_flush`, `viridian_hcall_ipi`, `viridian_ex_processor_masks` and `viridian_no_vp_limit`.
Note that `viridian_no_vp_limit` is automatically enabled when the maximum vCPU count is above 64, unless manually disabled with `viridian_no_vp_limit=false`.
Similarly, `viridian_ex_processor_masks` is automatically enabled when the maximum vCPU count is above 64 and either `viridian_hcall_remote_tlb_flush` or `viridian_hcall_ipi` is enabled.

If your VM is missing any of the above parameters, run the following command to enable them all:

<Terminal shell title="root@xcp-ng-host — Enabling Viridian extensions">{`
xe vm-param-set \\
  uuid=<vm-uuid> \\
  platform:viridian=true \\
  platform:viridian_time_ref_count=true \\
  platform:viridian_reference_tsc=true \\
  platform:viridian_apic_assist=true \\
  platform:viridian_crash_ctl=true \\
  platform:viridian_stimer=true \\
  platform:viridian_hcall_remote_tlb_flush=true \\
  platform:viridian_hcall_ipi=true \\
  platform:viridian_ex_processor_masks=true \\
  platform:viridian_no_vp_limit=true
`}</Terminal>

### Manage screen resolution

#### BIOS VM

For a BIOS VM, screen resolution can be managed directly through the OS:
- Right click on the desktop
- Display settings
- Choose resolution

#### UEFI VM

For a UEFI VM, changing Windows screen resolution requires installing the **XCP-ng Standard VGA Display Driver**.

This driver is part of the [Windows Guest Tools](#xcp-ng-windows-guest-tools) package.

After installing this driver, screen resolution can be managed directly through the OS.

### Booting a live Linux ISO on a Windows VM

When a VM is created from a Windows template, it might not be possible to boot a Linux system on it. This can be useful when one wants to modify the disk partitioning using a gparted ISO image for example.

The issue is due to a parameter value which is specific to Windows VMs and prevents the loading of the `xen-platform-pci` driver under Linux.

First, get the UUID of the Windows VM (visible in Xen Orchestra, or in the output of `xe vm-list`) and make sure it is powered off.

Open an ssh session to the XCP-ng host of the concerned VM and enter the following command:

<Terminal shell title="root@xcp-ng-host — Booting a live Linux ISO on a…">{`
xe vm-param-set uuid=VM-UUID platform:device_id=0001
`}</Terminal>

Where `VM-UUID` is the uuid of the Windows VM.

You should be able to boot the VM on any Linux ISO disk.

Once done with Linux, shut down the VM and restore the parameter to its original value with:

<Terminal shell title="root@xcp-ng-host — Booting a live Linux ISO on a…">{`
xe vm-param-set uuid=VM-UUID platform:device_id=0002
`}</Terminal>

## Linux VMs {#linux-vms}

### Linux Guest Tools

Xen guest drivers have been built-in in the Linux kernel for many years. All currently supported Linux distributions include them.

So all we need is to install the management agent, which comes either as a systemd or as a sysvinit service, depending on the Linux distribution. The service is usually named `xe-linux-distribution`.

Those guest tools can be installed:
* from the target distribution's online repositories if available
* from the Guest Tools ISO image that can be attached to any VM in XCP-ng

#### Install from the distro's online repositories

Distros may provide guest tools for XCP-ng and XenServer in their own repositories. When they don't, or when the packages are outdated, we enjoin you to contact them to ask for new packages. Upstream sources are available at https://github.com/xenserver/xe-guest-utilities.

Distros often have policies that forbid enabling new services by default, so most of the time the steps are:
* enable the appropriate repository
* install the package from it
* enable the service

##### CentOS and Fedora
Enable the EPEL repository in the VM, then:

<Terminal shell title="root@xcp-ng-host — CentOS and Fedora">{`
yum install xe-guest-utilities-latest
`}</Terminal>

The service is not enabled by default, so enable it and start it:

<Terminal shell title="CentOS and Fedora">{`
systemctl enable xe-linux-distribution
systemctl start xe-linux-distribution
`}</Terminal>

##### Alpine
Enable the `community` repository in `/etc/apk/repositories`, then:

<Terminal shell title="Alpine">{`
apk add xe-guest-utilities
`}</Terminal>

The service is not enabled by default, so enable it and start it:

<Terminal title="Alpine">{`
rc-update add xe-guest-utilities
rc-service xe-guest-utilities start
`}</Terminal>

##### Ubuntu

<Terminal shell title="Ubuntu">{`
apt install xe-guest-utilities
`}</Terminal>

Some older versions of Ubuntu, now EOL, may not have this package available in their repositories. Known such releases are 20.10 to 21.10. The best solution is to upgrade to a supported release. If this is really not possible, you may install the tools from the guest tools ISO.

*Feel free to add other distros to the above list if they provide the tools in their repositories.*

#### Deprecated: Install from the guest tools ISO

##### "Supported" Linux distributions

For distros that are supported by the `install.sh` script (Debian, CentOS, RHEL, SLES, Ubuntu...), the process is:
* Attach the guest tools ISO to the guest from Xen Orchestra or using `xe`.
* Then inside the VM, as root:

<Terminal shell title="'Supported' Linux distributions">{`
mount /dev/cdrom /mnt
bash /mnt/Linux/install.sh
umount /dev/cdrom
`}</Terminal>

* No need to reboot the VM even if the script asks to. That's an old message from back when it was needed to install a kernel module in addition to the management agent. We'll get rid of it at some point.
* Eject the guest tools ISO

##### New way (since 8.3 LTS):
Since ISOs are no longer supplied with XCP-ng, guest tools for Debian-based Distributions (.deb) and .rpm-based ones can be installed as follows:
Go to https://github.com/xenserver/xe-guest-utilities/releases and find the last (or desired) version and copy the weblink to your selected package.

<Terminal shell title="'Example-Download form XenServer">{`
wget https://github.com/xenserver/xe-guest-utilities/releases/download/v10.0.0/xe-guest-utilities_10.0.0-1_amd64.deb
dpgk -i xe-guest-utilities_10.0.0-1_amd64.deb
`}</Terminal>

##### Derived Linux distributions

If your Linux distribution is not recognized by the installation script but derives from one that is supported by the script, you can override the detection and force the tools to install by using:

<Terminal shell title="Derived Linux distributions">{`
bash /mnt/Linux/install.sh -d $DISTRO -m $MAJOR_VERSION
`}</Terminal>

Examples:
```
## derived from debian 10
bash /mnt/Linux/install.sh -d debian -m 10
## derived from RHEL or CentOS 8
bash /mnt/Linux/install.sh -d rhel -m 8
```

The likeliness for the installation to work correctly will depend on how much those distros differ from their "parent".

##### Other Linux distributions

For the remaining Linux distributions, mount the guest tools ISO as described above, then look for the `xe-guest-utilities_*_all.tgz` archive. Copy its contents on the system in `/etc` and `/usr`. It contains a System V init script by default but there's also a systemd unit file available on the ISO (`xe-linux-distribution.service`).

##### Specific cases

###### openSUSE Leap 15.2 with transactional-update

For the xe-daemon to start it is necessary that insserv is installed on the system. To make sure that is the case run

<Terminal shell title="openSUSE Leap 15.2 with transactional-update">{`
sudo transactional-update pkg install insserv-compat
`}</Terminal>

and as good measure reboot if it wasn't already installed.

To install the guest tools open up the chroot environment with

<Terminal shell title="openSUSE Leap 15.2 with transactional-update">{`
sudo transactional-update shell
`}</Terminal>

and mount the ISO like with every other derived distro

<Terminal shell title="openSUSE Leap 15.2 with transactional-update">{`
mount /dev/cdrom /mnt
bash /mnt/Linux/install.sh -d sles -m 15
umount /dev/cdrom
`}</Terminal>

To exit the chroot cleanly you have to kill the `xe-daemon` process that may have been automatically started. Otherwise you end up with a corrupted snapshot and transactional-update will fail.

And again reboot the system to go to your newest snapshot.

After the reboot enable the service and start it with

<Terminal shell title="openSUSE Leap 15.2 with transactional-update">{`
systemctl enable xe-linux-distribution.service
systemctl start xe-linux-distribution.service
`}</Terminal>

#### Update the guest tools

It's a good habit, and may be even required in some cases (that would then be described in the [Release Notes](../releases#xcp-ng-release-history)), to update the guest tools to their latest version when your XCP-ng hosts are updated.

Depending on the situation, just update from your distribution's online repositories, or follow the above installation process again.

### Performance drop after live migration for RHEL 8-like VMs

On some RHEL 8-like systems, running kernels prior to v4.20, and using XFS as default root file system, performance issues have been observed after a live migration under heavy disk activity.

XFS seems to have better performances with recent kernels but for older ones we recommend to use another journaled file system like EXT4.

### Distorted display console on Ubuntu UEFI VMs

This only concerns `UEFI` VMs running `Ubuntu` distributions. Also note that a default `Ubuntu` installation works just fine.

The default Ubuntu installation includes a package named `linux-modules-extra` containing the only driver (`bochs`) suitable for the VGA cards emulated by Qemu for the Xen Orchestra console. Removing this package leads to a scrambled display in the console so please don't do so.

For more details, the problem comes from `Ubuntu` kernels that don't have the `efi-framebuffer` driver compiled in. This driver should be used if the `bochs` driver isn't present and it is just not selected in the `Ubuntu` kernel build config. To be more precise, `Ubuntu` kernels try to use a driver called `simple-framebuffer` for which there seems to be an incompatibility with the way the OVMF UEFI bios initializes the VGA card, causing the distorted display.

## *BSD VMs {#bsd-vms}

### *BSD Guest Tools

We have split this section into several, see below.

### FreeBSD Guest Tools

FreeBSD is a 30+ year-old operating system. It is widely used to run all sorts of systems and has served as the basis for multiple OSes, such as: macOS, pfSense/OPNsense and FreeNAS → TrueNAS → zVault (see appliances further below). The Xen kernel modules are built and distributed in the GENERIC kernel, so if you haven't customised or recompiled your kernel, the drivers will be present.

To communicate with the hypervisor, you need to install two [ports](https://www.freebsd.org/ports/):
* [sysutils/xe-guest-utilities](https://www.freshports.org/sysutils/xe-guest-utilities/)
* [sysutils/xen-guest-tools](https://www.freshports.org/sysutils/xen-guest-tools/)

The `install.sh` script on the guest tools ISO does not yet support FreeBSD, so there is no point in mounting the guest tools ISO on a FreeBSD VM.

To manually [install xe-guest-utilities from a package](https://www.freebsd.org/doc/en_US.ISO8859-1/books/handbook/pkgng-intro.html) you can run:

<Terminal shell title="FreeBSD Guest Tools">{`
pkg install xen-guest-tools xe-guest-utilities
service xenguest start
`}</Terminal>

By default the `xe-daemon` will run if FreeBSD detects the Xen hypervisor at boot. If that autodetection fails for some reason, you can force it to try by putting `xenguest_enable=YES` in your `rc.conf` file: `sysrc xenguest_enable=YES`.

Run `service xenguest [stop|start|restart]` to respectively stop, start, or restart the `xe-daemon`.

### OpenBSD Guest Tools

On OpenBSD, the xen drivers are also already part of the kernel. The `install.sh` script doesn't support OpenBSD, but there are ways to install the management agent anyway.

:::tip
For OpenBSD search [the forum](https://xcp-ng.org/forum). See for example [this thread](https://xcp-ng.org/forum/topic/2582/guest-tools-for-openbsd).
:::

### FreeBSD-based appliances

#### pfSense/OPNsense Guest Tools

See [this section](../guides/pfsense/#2-install-guest-utilities) in the dedicated guide.

#### FreeNAS/TrueNAS Guest Tools

Note: iXsystems' TrueNAS Legacy 13.3 is the [final release](https://www.truenas.com/docs/core/13.3/gettingstarted/corereleasenotes/#133-u12-changelog) of their FreeBSD based line. It was in (some) [maintenance](https://www.truenas.com/blog/truenas-core-13-3-plans/)-only mode, but FreeBSD 13.x reached EoL on [April 30, 2026](https://www.freebsd.org/security/#sup). Please don't confuse with TrueNAS CORE Enterprise, which has a [different EoL](https://www.truenas.com/docs/core/13.0/gettingstarted/corereleasenotes/), but since it is tied to hardware, it is irrelevant to virtualization.

Since version 12.0-U1 of this OS, the package is preinstalled by default (see this [comment](https://github.com/xcp-ng/xcp/issues/446#issuecomment-720632737)). In more recent releases, the necessary daemon starts automatically when the system boots, so everything works out of the box. In case of older (but since 12.0-U1) releases, just create the rc.conf item `xenguest_enable` and set it to YES (see the [TrueNAS documentation](https://www.truenas.com/docs/core/13.3/coretutorials/systemconfiguration/configuringtunables/)) - then reboot or, if you do not plan to reboot the VM now, you can start the daemon manually by running the command `/usr/local/sbin/xe-daemon -p /var/run/xe-daemon.pid &`). After, you'll see a FreeBSD icon in your VM list on Xen Orchestra. Then, you can properly restart or shut down the VM from the XO (Lite) Web UI, among other actions.

For older releases, you will find more insights and options in [this issue](https://github.com/xcp-ng/xcp/issues/172#issuecomment-548181589) or [this issue](https://github.com/xcp-ng/xcp/issues/446).

#### zVault
A [fork](https://zvault.io/) of TrueNAS CORE (formerly FreeNAS), created when development stopped on TrueNAS CORE.

Since zVault started as a fork of TrueNAS Legacy 13.x, everything works out of the box, as stated in the FreeNAS/TrueNAS section above. This probably won't change, even in upcoming major releases.
