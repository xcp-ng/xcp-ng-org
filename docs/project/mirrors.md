# Mirrors

Copies of XCP-ng's packages and installation images, public or private.

Like a Linux distribution, XCP-ng's installation images and RPM repositories can be copied to other servers, called mirrors. There are two kinds, with different purposes:

| | Public mirror | Private mirror |
|---|---|---|
| Who uses it | Every XCP-ng user, redirected by mirrorbits | Only the hosts pointed at it |
| Purpose | Contribute to the XCP-ng project | Update hosts that can't reach our mirrors, save bandwidth, or validate updates before deploying them |
| Application to the project | Required, see [Public mirror](#add-your-mirror) | None, see [Private mirror](#private-mirror) |
| Prerequisites | HTTPS, rsync, IPv4 and IPv6, bandwidth, monitoring... | Your own choices |

Both sync the XCP-ng repositories the same way, with rsync, from another mirror: see [Sync a mirror](#sync-a-mirror). A private mirror can also hold a copy of the repositories on `repo.vates.tech`, made with `dnf reposync`: see [Repositories on repo.vates.tech](#repo-vates-tech).

In air-gapped networks, even a private mirror can't sync from the internet, so updates have to be brought in by other means, which this page does not cover. Vates provides a supported way to update such setups.

## Mirrorbits and the primary mirror {#original-mirror}

XCP-ng uses [mirrorbits](https://github.com/etix/mirrorbits) to redirect download requests to an appropriate mirror based on their update status and geographical position.

`mirrors.xcp-ng.org` is the base for all download links, either downloads of installation ISO images, or RPM repositories used by `yum` to download updates.

`updates.xcp-ng.org` is the primary mirror: we publish updates there first, and it is the reference for the other mirrors. Mirrorbits also redirects requests to it when the other mirrors don't have the requested file.

Some repositories are not on the mirrors but on `repo.vates.tech`: notably the LINSTOR packages used by [XOSTOR](../../xostor), and some preview repositories.

## List of mirrors {#list-of-mirrors}

You can check our live list of mirrors at this URL: [https://mirrors.xcp-ng.org/?mirrorstats](https://mirrors.xcp-ng.org/?mirrorstats)

:::tip
If loading this page fails due to too many redirections, just go to [https://xcp-ng.org](https://xcp-ng.org) once, then try again.
:::

## Public mirror {#add-your-mirror}

Anyone or any entity can submit a mirror to our approval so that we add it to the list used by mirrorbits. It is a way to contribute to the XCP-ng project!

If you don't want your mirror added to that list, see [Private mirror](#private-mirror) instead.

### Prerequisites

In order to guarantee the quality of the mirrors offered to our users, there are some prerequisites:
* Offer HTTPS
  * You need a valid certificate and must renew it in time to avoid downtime.
  * If you already provided a mirror but are unsure if we added it as an HTTP or HTTPS mirror, check https://mirrors.xcp-ng.org/README.txt?mirrorlist&https=1, which selects HTTPS mirrors and lists the others in an "Excluded Mirrors" section.
* Offer read-only `rsync`. Two reasons:
  * Mirrorbits needs this to regularly check the state of the mirror and automatically disable outdated or broken mirrors.
  * This will allow nearby mirrors to sync from yours in the future, if needed.
* Provide both IPv4 and IPv6 addresses
* Sync from a quickly updated mirror (the first mirrors will sync from our primary mirror) at least once an hour, preferably four times an hour.
* Sync the whole mirror tree.
* Provision enough disk space for future growth, and monitor available space to avoid sync failures.
* Minimum bandwidth: 100 Mbit/s. Preferably 1 Gbit/s or more. At some point, we may refuse applications that offer only 100 Mbit/s in areas with already enough quicker mirrors available.
* Available 24/7.
* Monitor your mirror to detect and fix any failures. We don't require 99.99% uptime, but broken mirrors cause extra work that we gladly avoid if we can. We prefer no mirror rather than an unstable mirror.

If one of those prerequisites is causing an issue to you as a mirror provider, tell us.

Sync it as described in [Sync a mirror](#sync-a-mirror). If you sync from our primary mirror, rsync access will be unlocked for your host after your application. See below.

:::info
If you built a mirror in the past, you may remember that a Let’s Encrypt certificate workaround was required to allow XCP-ng 8.2.x users to perform a netinstall. Since XCP-ng 8.2.x has now reached end of life, this workaround is no longer necessary.
:::

### Send your application

Send an e-mail to mirrors (AT) xcp-ng [DOT] org, following the example below:

Subject: "Mirror application for mymirror.example.com".

Body:
```
Server name: mymirror.example.com
City: Paris
Country: France
GPS coordinates: 45.738600, 4.889860 (or "auto" to let GeoIP locate your mirror)
Bandwidth: 1 Gbit/s
Source mirror: updates.xcp-ng.org
Hostname, IPv4 and IPv6: mymirror.example.com, 203.0.113.23, 2001:db8::1
Sync frequency: every 15 min
HTTP(S) URL: https://mymirror.example.com/
RSYNC URL: rsync://mymirror.example.com/xcp-ng/
Other prerequisites from https://docs.xcp-ng.org/project/mirrors checked: yes
Main contact: John Doe <john.doe@...>
```

"Source mirror" is the mirror you will sync from. At this stage, we suggest that the source always be `updates.xcp-ng.org` which is the primary, most up to date, mirror. Rsync is restricted by default on this mirror, so we need you to provide either a hostname or an IP address access that will be allowed to sync from it (Hence the "Hostname, IPv4 and IPv6:..." line above). You may sync from another mirror if you prefer: [choose one close to you that updates quickly](https://mirrors.xcp-ng.org/?mirrorstats) and review your choice from time to time.

Feel free to ask any question in your application message.

## Sync a mirror {#sync-a-mirror}

Private and public mirrors sync the same way, with rsync:

<Terminal shell title="How to sync">{`
rsync -rlpt --delete-delay --delay-updates mirror.example.com::xcp-ng/ /srv/mirror/xcp-ng/
`}</Terminal>

The whole tree took 124 GB in December 2026, and grows with each update. A private mirror can sync less: see [Sync only some versions](#partial-sync).

Replace `mirror.example.com::xcp-ng/` with the rsync URL of your source: for a private mirror, see [Choose a source](#choose-a-source). The URL of our primary mirror, `updates.xcp-ng.org::repo/`, only works once we have granted access to your server.

With `--delete-delay`, rsync deletes the files removed at the source once the transfer is over, and with `--delay-updates`, it puts the updated files in place at the end too, so hosts reading your mirror during a sync will rarely see new metadata that refers to packages not copied yet. `--delay-updates` needs some extra disk space during the sync.

We advise running the sync as a dedicated user that owns the mirror, rather than as root: `rsync -rlpt` doesn't set file owners, so it doesn't need root, and an rsync running as root would expose the whole system to its source in case of a flaw in rsync. The examples on this page use an `xcp-ng-mirror` user, with `/var/lib/xcp-ng-mirror` as its home directory.

To follow our updates, run the sync on a schedule, then the [check](#check-mirror-health). For example, every 30 minutes with cron, with `flock` so that a slow sync won't overlap with the next one:

<Terminal shell title="/etc/cron.d/xcp-ng-mirror">{`
*/30 * * * * xcp-ng-mirror flock -n /var/lib/xcp-ng-mirror/sync.lock sh -c 'rsync -rlpt --delete-delay --delay-updates --timeout=600 mirror.example.com::xcp-ng/ /srv/mirror/xcp-ng/ && /usr/local/bin/check-mirror.sh'
`}</Terminal>

The lock file is in the home directory of the user, because only root can write to `/run/lock` on some distributions.

### Check a mirror {#check-mirror-health}

These checks work on any mirror: your own copy, the mirror you sync from, or a mirror you consider as a source.

A mirror may be outdated, or compromised:

* yum checks the signatures of the RPMs and of the repository metadata on every update (see [Security](#security)), which protects hosts against packages modified on a compromised mirror. ISO images come with a signed checksum file: [check them](#check-an-iso-image) whatever mirror you got them from.
* Signatures show that packages and metadata come from XCP-ng. They don't show whether they are the latest. An outdated mirror, or a malicious one, can keep serving an older set of packages and metadata that is still validly signed. Hosts would then see no new update, security fixes included, and yum would report no error.

So check your copy after each sync. If you sync from a public mirror rather than from our primary mirror, also compare your copy with other public mirrors: this will show you when your source falls behind.

#### Trace file {#check-trace}

The `trace` file, at the root of the tree, holds the time when our primary mirror last updated it, as a Unix timestamp. We update it every minute, and mirrors copy it with the rest of the tree, so its age shows how long ago a mirror got the state of our primary mirror:

<Terminal shell title="Age of the trace file, in minutes">{`
echo $(( ($(date +%s) - $(cat /srv/mirror/xcp-ng/trace)) / 60 ))
echo $(( ($(date +%s) - $(curl -fsS https://mirror-a.example.org/xcp-ng/trace)) / 60 ))
`}</Terminal>

If the age goes well beyond the sync intervals of the mirror and of its source, for example beyond a few hours, the sync fails or the source is late. A recent trace file doesn't show that the rest of the sync went through, though: the comparisons below do.

#### Compare the metadata with other public mirrors {#compare-with-other-mirrors}

Each repository has a `repodata/repomd.xml` file, rewritten at every update. The script below compares your copies of these files with those of two public mirrors other than your source, picked from the [list of mirrors](https://mirrors.xcp-ng.org/?mirrorstats). It downloads only these small files, over HTTPS, as hosts would. Don't use our primary mirror: the public mirrors sync from it, and we want to keep its load low. If the files differ, your copy, your source or one of these two mirrors is late.

Save the script and make it executable. The examples on this page run it as `/usr/local/bin/check-mirror.sh`. In the script, set `REFS` to the URLs of the two mirrors, and `REPOS` to the repositories that the hosts use: run `yum repolist enabled` on a host to list them, and read their paths in the `baseurl` lines of `/etc/yum.repos.d/`. You can also pass these values as environment variables, as in the [check of the copies from repo.vates.tech](#check-vates).

<Terminal shell title="check-mirror.sh">{`
#!/bin/sh
# Compare the repository metadata of a local mirror with other public mirrors.
MIRROR=\${MIRROR:-/srv/mirror/xcp-ng}
REFS=\${REFS:-"https://mirror-a.example.org/xcp-ng https://mirror-b.example.org/xcp-ng"}
REPOS=\${REPOS:-"8/8.3/base/x86_64 8/8.3/updates/x86_64"}

tmp=$(mktemp) || exit 1
trap 'rm -f "$tmp"' EXIT
status=0
for repo in $REPOS; do
    f=$repo/repodata/repomd.xml
    for ref in $REFS; do
        if ! curl -fsS -o "$tmp" "$ref/$f"; then
            echo "UNKNOWN: cannot fetch $ref/$f"
            status=1
        elif ! cmp -s "$tmp" "$MIRROR/$f"; then
            echo "DIFFERS from $ref: $f"
            status=1
        fi
    done
done
exit $status
`}</Terminal>


A difference right after we publish an update is normal: it will last until all these mirrors are synced. Alert only when a difference lasts longer than their sync intervals, for example more than a few hours. The mirrorbits status below will then tell you which mirror is late. If one of your two reference mirrors is often late, pick another one.

#### Compare the whole tree with rsync {#compare-with-rsync}

Public mirrors offer rsync, so you can also compare the whole tree of two mirrors, file by file, by size and date. This command lists the files on both sides without downloading them, and prints the differences:

<Terminal shell title="Compare the whole tree">{`
list() { rsync -r --list-only "$@" | awk '/^-/ {print $2, $3, $4, $5}'; }
diff <(list mirror-a.example.org::xcp-ng/) <(list /srv/mirror/xcp-ng/)
`}</Terminal>

Each side can be an rsync URL or a local directory. If you sync only some versions, add your filters before each of the two paths. The `trace` file will differ unless both mirrors synced at the same time.

Right after a sync, compare your copy with your source: a difference will show that the source changed during your sync, so that your copy may hold only part of an update. Sync again in that case.

rsync shows what a mirror's rsync server holds, which may differ from what its web server serves. The comparison over HTTPS above checks what hosts get.

#### Mirrorbits status

Add `?mirrorlist` to a file's URL, for example [https://mirrors.xcp-ng.org/8/8.3/updates/x86_64/repodata/repomd.xml?mirrorlist](https://mirrors.xcp-ng.org/8/8.3/updates/x86_64/repodata/repomd.xml?mirrorlist). The page shows the file's SHA256, the mirrors mirrorbits would redirect you to, and the mirrors it excludes, with the reason: `File size mismatch` (outdated or incomplete), `Unreachable`, or `Disabled`. In the [list of mirrors](https://mirrors.xcp-ng.org/?mirrorstats), you can see whether each mirror is up.

Mirrorbits only compares file sizes, and scans the mirrors from time to time. Use this status to choose a source or to understand a failure, and the comparisons above to check a mirror.

#### Sync failures

Check the exit code of `rsync` and alert if the sync fails. Keep a second source in mind, and switch to it if the first one fails or stays late.

## Private mirror {#private-mirror}

A private mirror isn't added to the list of public mirrors: it serves only the hosts pointed at it. It doesn't need an application, and the prerequisites of public mirrors don't apply.

These hosts will get their updates, bug fixes and security fixes from your mirror only, and only as long as you keep it synced.

There are two ways to run it:

* Most users let their hosts follow our updates. They sync their mirror on a schedule, so that their hosts can install each update soon after we publish it.
* Organizations that validate updates before deploying them freeze their mirrors instead. They sync by hand at the start of each validation round, test that state on test hosts, then deploy exactly that state to production. See [Freeze updates](#freeze-updates).

The steps:

1. [Choose a source](#choose-a-source) to sync from.
2. [Sync your mirror](#sync-a-mirror), on a schedule or at each validation round: the whole tree or [only some versions](#partial-sync).
3. [Check your mirror](#check-mirror-health) after each sync.
4. [Serve your private mirror](#serve-your-private-mirror) over HTTPS or HTTP.
5. [Point the hosts at it](#point-your-hosts).

If the hosts use repositories on `repo.vates.tech`, such as the LINSTOR packages for XOSTOR, these repositories need a copy of their own: see [Repositories on repo.vates.tech](#repo-vates-tech).

The examples on this page sync into `/srv/mirror/xcp-ng`, served as `https://mirror.example.internal/xcp-ng/`.

### Choose a source {#choose-a-source}

Sync from a public mirror close to you that is itself synced often: pick one from the [list of mirrors](https://mirrors.xcp-ng.org/?mirrorstats). Public mirrors must offer read-only rsync to the mirrorbits server, and most of them open it to everyone.

The rsync URL is usually given on the mirror's website. Otherwise, run `rsync mirror.example.com::` to list the server's modules, then `rsync mirror.example.com::xcp-ng/` to list a module: the root of the tree holds `8/`, `9/`, `isos/` and `netinstall/`.

Monitor that mirror, to detect when it falls behind or has other problems: see [Check a mirror](#check-mirror-health).

Don't sync from our primary mirror, `updates.xcp-ng.org`: the public mirrors sync from it, and we want to keep its load low. Its rsync is restricted, and open to private mirrors only on request: see [Rsync access on request](#rsync-access-on-request). Don't copy it over HTTP(S) either.

We may offer a supported source for private mirrors in the future, separate from the primary mirror.

### Serve your private mirror {#serve-your-private-mirror}

You can use any static web server, with the synced directory in its document root.

We recommend HTTPS. Plain HTTP also works, as yum checks the signatures either way. But signatures don't protect hosts against someone on the network who would serve them an older, validly signed copy of the repositories, with packages that have known vulnerabilities (see [Check a mirror](#check-mirror-health)). HTTPS adds a protection against this, as hosts then authenticate the server they download from.

For that, hosts must trust your server's certificate. A certificate from a public certificate authority will work as is. If you use an internal authority instead, add its certificate to the trust store of each host: copy it to `/etc/pki/ca-trust/source/anchors/`, then run `update-ca-trust`.

### Point the hosts at it {#point-your-hosts}

Change only the `baseurl` lines of the repository files installed with XCP-ng. Keep the section names, such as `[xcp-ng-base]` and `[xcp-ng-updates]`: they are the repository IDs. Keep the other lines too, notably `gpgcheck=1`, `repo_gpgcheck=1` and `gpgkey`: they make yum check the signatures.

Don't add a repository file of your own instead. Xen Orchestra only uses the official repository IDs when it updates hosts, so it would ignore a file with other IDs. And a file of your own that reused the official IDs would make yum warn on every run and keep only one of the two definitions.

In `/etc/yum.repos.d/xcp-ng.repo`, each `baseurl` line lists two URLs, `mirrors.xcp-ng.org` then `updates.xcp-ng.org` as a fallback. Replace the two of them with the single URL of your mirror, so that hosts will never fall back to public mirrors.

Example, for the `[xcp-ng-updates]` section:

```
# Before
baseurl=http://mirrors.xcp-ng.org/8/8.3/updates/x86_64/ http://updates.xcp-ng.org/8/8.3/updates/x86_64/
# After
baseurl=https://mirror.example.internal/xcp-ng/8/8.3/updates/x86_64/
```

To change all the sections at once, on each host:

<Terminal shell title="Point xcp-ng.repo at your mirror">{`
sed -i -E 's#^baseurl=http://mirrors\\.xcp-ng\\.org/([^ ]*) .*#baseurl=https://mirror.example.internal/xcp-ng/\\1#' /etc/yum.repos.d/xcp-ng.repo
yum clean metadata
`}</Terminal>

This command changes the disabled sections too, such as `[xcp-ng-testing]`, so that a host will use your mirror even with `--enablerepo`. It fits the files of XCP-ng 8.3: check the result, and adapt it for other versions.

For the repositories on `repo.vates.tech`, see [Point the hosts at the repo.vates.tech copy](#point-vates-repositories).

#### Many hosts {#point-many-hosts}

Rather than running the commands on each host, you can edit the repository files once, then copy them to every host of the same XCP-ng version, with your configuration management tool for example. RPM keeps your changes to these repository files when it installs or updates their packages, so you can also copy a file before installing its package: for example, if you copy `xcp-ng-linstor.repo` before installing `xcp-ng-release-linstor`, RPM will keep your file and save its own as `xcp-ng-linstor.repo.rpmnew`.

#### After updates and upgrades {#point-hosts-after-upgrades}

Your changes will survive package updates. If an update brings a new version of a repository file, RPM will keep yours and save the new one next to it, as `xcp-ng.repo.rpmnew` for example. Compare the two and carry over what changed, such as a new repository.

For a new XCP-ng version, such as 9.0 after 8.3, start again from that version's official repository files: the list of repositories, their names, and the layout of the tree may change between versions. An upgrade from an installation ISO will put the official files back, and remove any certificate authority you added to the host's trust store. Redo these changes after the upgrade: otherwise, the host will update from our mirrors, or fail to update if it can't reach them.

#### Network installation {#point-netinstall}

To install hosts over the network from your own server, you don't need a mirror: you can serve the content of an installation ISO image from any web server, as described in [PXE boot install](../../installation/install-xcp-ng#pxe-boot-install). If your mirror includes the network installation tree (`netinstall/8.3/`), you can also give its URL to the installer instead of `http://mirrors.xcp-ng.org/netinstall/8.3`. Your internal certificate authority isn't in the installer's trust store: for this URL, use HTTP or a certificate from a public authority.

Either way, the new host will get the official repository files: point it at your mirror as above.

### Sync only some versions {#partial-sync}

We recommend that you sync the whole tree: your copy will then stay complete without any maintenance.

If disk space or bandwidth is a constraint, we advise syncing whole versions, rather than individual repositories such as `base` or `updates`. Filters on whole versions are simpler, and less likely to miss a repository you need: you may think that `updates` is enough, but packages in `updates` sometimes need packages from `base`.

The top of the tree:

```
7/            Older releases, no longer supported
8/            Repositories of XCP-ng 8.x: 8/8.3/ for XCP-ng 8.3
9/            Repositories of XCP-ng 9
isos/         Installation ISOs (isos/8.3/) and driver ISOs (isos/drivers/)
netinstall/   Network installation trees (netinstall/8.3/)
trace         Time of the last update of our primary mirror
```

Sizes in December 2026: 124 GB for the whole tree, 90 GB for `8/` (46 GB for `8/8.3/`), 12 GB for `isos/` (6.5 GB for `isos/8.3/`), 12 GB for `7/`, 5 GB for `9/`, and 0.7 GB for `netinstall/8.3/`. The LINSTOR repository for 8.3 on `repo.vates.tech` took 0.4 GB.

Example that keeps only the RPM repositories of XCP-ng 8.3, and the [trace file](#check-trace):

<Terminal shell title="Sync the XCP-ng 8.3 repositories only">{`
rsync -rlpt --delete-delay --delay-updates \\
  --include='/trace' --include='/8/' --include='/8/8.3/***' --exclude='*' \\
  mirror.example.com::xcp-ng/ /srv/mirror/xcp-ng/
`}</Terminal>

Neither rsync nor the [check](#check-mirror-health) will notice a directory that your filter leaves out. Make sure that your filter covers every `baseurl` of the hosts' repository files.

### Repositories on repo.vates.tech {#repo-vates-tech}

If the hosts use packages from `repo.vates.tech` (LINSTOR for XOSTOR, preview repositories), you need a copy of them in your private mirror too. They are not on any public mirror, and `repo.vates.tech` doesn't offer rsync to everyone.

Copy them with `dnf reposync`, which comes in these packages:

* `dnf-plugins-core` on Enterprise Linux;
* `dnf5-plugins` on Fedora;
* `dnf` and `dnf-plugins-core` on Debian and its derivatives. There, dnf warns that it can't detect the release version: you can ignore this warning.

Don't use the older `reposync` from `yum-utils`: it doesn't copy the metadata.

If `reposync` doesn't work for you, you can ask for rsync access: see [Rsync access on request](#rsync-access-on-request). We may also offer rsync to everyone in the future, from a copy that we would maintain, if enough users ask for it.

#### Copy the repo.vates.tech repositories {#copy-vates}

First, download our public key and check its fingerprint, as described in [Import the public key](#import-the-public-key), and save it as `/etc/xcp-ng-mirror/RPM-GPG-KEY-xcpng`. Then describe the repositories to copy in a file of their own, with signature checks on, and with `gpgkey` pointing at the key you checked:

```
# /etc/xcp-ng-mirror/vates.repo
[xcp-ng-linstor]
name=XCP-ng LINSTOR
baseurl=https://repo.vates.tech/xcp-ng/8/8.3/linstor/x86_64/
gpgcheck=1
repo_gpgcheck=1
gpgkey=file:///etc/xcp-ng-mirror/RPM-GPG-KEY-xcpng
```

Then copy each repository with its metadata:

<Terminal shell title="Copy the LINSTOR repository for 8.3 from repo.vates.tech">{`
dnf reposync -y --setopt=reposdir=/etc/xcp-ng-mirror --repoid=xcp-ng-linstor \\
  --download-metadata --delete --norepopath \\
  -p /srv/mirror/vates/xcp-ng/8/8.3/linstor/x86_64/
`}</Terminal>

With `repo_gpgcheck=1`, dnf checks the signature of the repository metadata. dnf imports the key named in `gpgkey` on the first run, and with `-y` it accepts the key without asking: hence a local key whose fingerprint you checked, rather than a URL.

`--download-metadata` keeps the repository metadata as published, with its signature, so that hosts will accept your copy. Don't rebuild the metadata with `createrepo`: the result would have no signature, and hosts would refuse it.

Run this copy at the same time as the sync of the XCP-ng tree, in the same cron job for example: the LINSTOR packages go with the XCP-ng packages of the same date.

#### Check the repo.vates.tech copy {#check-vates}

Compare your copy with `repo.vates.tech`, the only server that carries these repositories. This uses the script of [Compare the metadata with other public mirrors](#compare-with-other-mirrors):

<Terminal shell title="Check the LINSTOR repository">{`
MIRROR=/srv/mirror/vates/xcp-ng REFS=https://repo.vates.tech/xcp-ng REPOS=8/8.3/linstor/x86_64 /usr/local/bin/check-mirror.sh
`}</Terminal>

#### Point the hosts at the repo.vates.tech copy {#point-vates-repositories}

The hosts get `/etc/yum.repos.d/xcp-ng-linstor.repo` with the `xcp-ng-release-linstor` package, which comes from the XCP-ng repositories, so from your mirror. Install this package first, then edit its file, and install the LINSTOR packages last, or copy your file to the hosts beforehand (see [Many hosts](#point-many-hosts)). Its `baseurl` lines list a single `repo.vates.tech` URL. Do the same in the preview repository files if you use them.

Example, for the `[xcp-ng-linstor]` section, with the copy made above:

```
# Before
baseurl=https://repo.vates.tech/xcp-ng/8/8.3/linstor/x86_64/
# After
baseurl=https://mirror.example.internal/vates/xcp-ng/8/8.3/linstor/x86_64/
```

Or, on each host:

<Terminal shell title="Point xcp-ng-linstor.repo at your mirror">{`
sed -i 's#^baseurl=https://repo\\.vates\\.tech/#baseurl=https://mirror.example.internal/vates/#' /etc/yum.repos.d/xcp-ng-linstor.repo
yum clean metadata
`}</Terminal>

### Rsync access on request {#rsync-access-on-request}

If no public mirror works for you, or if you can't copy the repositories on `repo.vates.tech` with `reposync`, you can ask us to allow your server to sync from `updates.xcp-ng.org` or `repo.vates.tech` with rsync. It is not the default way to feed a private mirror. We review each request, and the answer can be no, notably when you could sync from a public mirror.

Say clearly in your request that it is for a private mirror, and why you can't sync from a public mirror or use `reposync`.

Send an e-mail to mirrors (AT) xcp-ng [DOT] org with:

```
Subject: Private mirror rsync access for <your organization>

Server(s) to sync from: updates.xcp-ng.org and/or repo.vates.tech
Public IPv4 and IPv6 addresses your mirror syncs from: 203.0.113.23, 2001:db8::1
Sync frequency: every hour
What you sync: whole tree / XCP-ng 8.3 only / LINSTOR repository...
How you will use the mirror, and why a public mirror or reposync doesn't fit:
Main contact: John Doe <john.doe@...>
```

### Freeze updates {#freeze-updates}

Some organizations validate updates before deploying them. For that, they need to freeze a state of the repositories, validate it on test hosts, then deploy exactly that state to production, whatever we published in the meantime. A mirror synced on a schedule doesn't allow it: an update published during your tests would reach your production hosts untested.

To freeze updates, run two private mirrors, and change each of them only when you decide to:

* The validation mirror. You sync it by hand when you start a validation round, and leave it unchanged until the next round. Your test hosts update from it.
* The production mirror. Your production hosts update from it. It never syncs from outside: you sync it from the validation mirror once you have validated it, and leave it unchanged until the next promotion.

In the examples, each of the two mirrors holds the XCP-ng tree in `xcp-ng/`, as a regular private mirror does.

Both mirrors use the same repository paths. Test hosts and production hosts differ only by the URL in their `baseurl` lines (see [Point the hosts at it](#point-your-hosts)), so updates from Xen Orchestra work on both.

A validation round:

1. Sync the validation mirror from your source. Don't schedule this sync: run it only when you start a round.
2. Check the validation mirror: [compare the whole tree with your source](#compare-with-rsync), then [compare its metadata with other public mirrors](#compare-with-other-mirrors). If we published an update during your sync, or if your source was late, your copy may hold an older state or only part of an update, and you would validate, then deploy, that state. If a comparison shows a difference, sync again.
3. Update your test hosts from it the regular way (see [Updates](../../management/updates)), and run your tests. With test hosts close to your production setup (hardware, storage, network, pool size), you will catch more problems.
4. Sync the production mirror from the validation mirror, not from your source: syncing from your source would bring whatever we published since step 1, which you haven't tested. When both mirrors are directories on the same server:

   <Terminal shell title="Sync the production mirror from the validation mirror">{`
   mkdir -p /srv/mirror/production
   rsync -rlpt --delete-delay --delay-updates --link-dest=/srv/mirror/validation/xcp-ng/ /srv/mirror/validation/xcp-ng/ /srv/mirror/production/xcp-ng/
   `}</Terminal>

   With `--link-dest`, the files of the XCP-ng tree that didn't change will be hard links to those of the validation mirror, and will take no extra space. This assumes a file system that supports hard links: otherwise, remove this option.

5. Update your production hosts.

After each change to a mirror, in step 3 as in step 5, hosts may take a few hours to see the new packages, because yum keeps the repository metadata in cache on each host. Run `yum clean metadata` on a host if needed to make yum read the mirror again without waiting.

#### Keep each round as a snapshot {#freeze-snapshots}

Instead of two mirrors that you sync, you can keep each validation round in a dated directory, and make the validation and production mirrors symbolic links to these directories. The promotion will then become a switch in one step, and you can keep as many rounds as you need. With `--link-dest`, the files that didn't change since the previous round will be hard links to it, and will take no extra space.

<Terminal shell title="Start a validation round">{`
prev=$(readlink -f /srv/mirror/production)
new=/srv/mirror/snapshots/$(date +%F-%H%M)
mkdir -p "$new"
rsync -rlpt --link-dest="$prev/xcp-ng" mirror.example.com::xcp-ng/ "$new/xcp-ng/"
ln -sfn "$new" /srv/mirror/validation
`}</Terminal>

Use the source and filters of [Sync a mirror](#sync-a-mirror). With the time in the directory name, you can start more than one round on the same day. For the first round, there is no previous snapshot: rsync will warn that the `--link-dest` directory doesn't exist, and copy everything.

<Terminal shell title="Promote the validated round to production">{`
round=/srv/mirror/snapshots/2026-12-02-0930
ln -sfn "$round" /srv/mirror/production.new
mv -T /srv/mirror/production.new /srv/mirror/production
`}</Terminal>

Set `round` to the round you validated: `readlink /srv/mirror/validation` shows the one your test hosts use.

`mv -T` replaces the link in one step, so each request will get either the old state or the new one, never a mix. A yum run that spans the switch may fail, and will work when run again. Configure your web server to follow symbolic links, and to serve `/srv/mirror/validation` and `/srv/mirror/production` under two different URLs.

To roll back, for example if an update causes a problem in production and you want to stop offering it to hosts not updated yet, promote the previous round: run the same commands with `round` set to its directory. The hosts that have installed it will keep it: rolling back the mirror doesn't downgrade them. Downgrading hosts is a separate topic, with no guaranteed way, as an update may change the XAPI database in a way that is not compatible with previous versions.

Once you no longer need a round for a rollback, you can delete its directory. The other rounds will keep their files: a file shared through hard links stays on disk as long as one round still uses it.

#### Freeze the repo.vates.tech copies {#freeze-vates}

If your hosts use [repositories on repo.vates.tech](#repo-vates-tech), freeze them in the same rounds as the XCP-ng tree, so that your test hosts validate them with the XCP-ng packages they go with. In the examples, each mirror or round holds them in `vates/`, next to `xcp-ng/`.

In each round, [copy them](#copy-vates) right after the sync of the XCP-ng tree, and [check them](#check-vates) with the rest of the validation mirror in step 2. These copies are small, and get no hard links: `dnf reposync` can rewrite a file in place, which would then change it in production too.

With two mirrors, run `dnf reposync` in the validation mirror, and promote the copies with the XCP-ng tree in step 4:

<Terminal shell title="Sync the production copies from the validation mirror">{`
rsync -rlpt --delete-delay --delay-updates /srv/mirror/validation/vates/ /srv/mirror/production/vates/
`}</Terminal>

With snapshots, once you have started a round, start its copies from a full copy of those of the previous round:

<Terminal shell title="Copy the repo.vates.tech repositories into a new round">{`
prev=$(readlink -f /srv/mirror/production)
new=$(readlink -f /srv/mirror/validation)
cp -a "$prev/vates" "$new/vates"
dnf reposync -y --setopt=reposdir=/etc/xcp-ng-mirror --repoid=xcp-ng-linstor \\
  --download-metadata --delete --norepopath \\
  -p "$new/vates/xcp-ng/8/8.3/linstor/x86_64/"
`}</Terminal>

For the first round, `cp` will have nothing to copy, and `dnf reposync` will download everything. The promotion and the rollback switch the whole round, these copies included.

#### Keep frozen mirrors up to date {#freeze-reminder}

Your hosts won't receive any fix, security fixes included, until you run a round. We publish updates regularly, and many of them fix security issues. To keep up, we suggest that you:

* follow the [update announcements](../../management/updates#get-information-about-the-updates): we announce the coming updates in the forum topic while they are in testing, so you can plan a round before they are released;
* run rounds on a fixed schedule, start one sooner when a security update is announced, and shorten the validation for urgent fixes rather than wait for the next round;
* let your monitoring remind you, for example by touching a stamp file at each promotion, [comparing the metadata](#compare-with-other-mirrors) of the production mirror with other public mirrors every day, and alerting when they differ and the stamp file is older than your policy allows:

<Terminal shell title="Reminder">{`
# After each promotion
touch /srv/mirror/last-promotion

# Every day. Replace N with the number of days your policy allows.
if ! MIRROR=/srv/mirror/production/xcp-ng /usr/local/bin/check-mirror.sh >/dev/null &&
   [ -n "$(find /srv/mirror/last-promotion -mtime +N)" ]; then
    echo "Production mirror late on updates or check failed, last promotion over N days ago"
fi
`}</Terminal>

## Security {#security}

### Context

When you download something from the internet, there is always a chance that the file you get has been corrupted by the transfer, or worse altered voluntarily by someone with malicious intentions.

So for important files, a good habit is to check the file against a [cryptographic hash](https://en.wikipedia.org/wiki/Cryptographic_hash_function) of the file. Usually the (quite weak) `MD5` hash function, or something stronger like `SHA256`.

**But what if someone also modified the hash file?**

This is a valid concern: maybe you are downloading from a mirror whose owner you don't trust fully, or maybe the server you are downloading from has been hacked. If someone managed to modify the file you want to download, they probably also modified the hash file too. That's where we need [cryptographic signatures](https://en.wikipedia.org/wiki/Digital_signature). Files can be signed with a private key, and you can use the corresponding public key to check the validity of the signature.

### In XCP-ng

Since XCP-ng 7.6, we use [GPG](https://gnupg.org/) to sign:
* SHA256 sums for installation ISOs
* SHA256 sums for the repository configuration files used for `yum`-style [upgrades](../../installation/upgrade) (`xcp-ng-8.1.repo`, `xcp-ng-8.2.repo`). There is none for XCP-ng 8.3, which can only be reached by upgrading from the ISO. On 8.3, `/etc/yum.repos.d/xcp-ng.repo` comes from the signed `xcp-ng-release` RPM.
* Every RPM package. They are automatically checked by `rpm` on an installed XCP-ng.
* Repository metadata. They are automatically checked by `yum` on an installed XCP-ng.

XCP-ng 9 signs its RPM packages and repository metadata with a separate key, the XCP-ng 9 Key: see [Import the XCP-ng 9 public key](#xcp-ng-9-key).

#### Import the public key

Before you can use our public key to verify the authenticity of a downloaded file, you need to import it.

Download the key

<Terminal shell title="Import the public key">{`
wget https://xcp-ng.org/RPM-GPG-KEY-xcpng
`}</Terminal>

A key is of no use if you can't trust it. So check its fingerprint.

<Terminal title="Import the public key">{`
gpg --quiet --with-fingerprint RPM-GPG-KEY-xcpng
pub  2048R/3FD3AC9E 2018-10-03 XCP-ng Key (XCP-ng Official Signing Key) <security@xcp-ng.org>
      Key fingerprint = 34AC 2EB6 8248 FED6 D076  838A CD75 783A 3FD3 AC9E
sub  2048R/2EB0DF19 2018-10-03
`}</Terminal>

If your version of gpg doesn't display fingerprints anymore, try instead:

<Terminal shell title="Import the public key">{`
gpg --import --import-options show-only RPM-GPG-KEY-xcpng
`}</Terminal>

with expected output:
```
pub   rsa2048 2018-10-03 [SC]
      34AC2EB68248FED6D076838ACD75783A3FD3AC9E
uid                      XCP-ng Key (XCP-ng Official Signing Key) <security@xcp-ng.org>
sub   rsa2048 2018-10-03 [E]
```

Note: if you fear that someone altered this document as part of a sophisticated attack,
you can also check that the fingerprint stored in our GitHub repository is the same:
[https://github.com/xcp-ng/xcp-ng-release/blob/8.3/RPM-GPG-KEY-xcpng-info.txt](https://github.com/xcp-ng/xcp-ng-release/blob/8.3/RPM-GPG-KEY-xcpng-info.txt)
(and in case you think someone might have altered the above link, check that the repository does actually belong to the XCP-ng project).

Now import the key with `gpg`:

<Terminal shell title="Import the public key">{`
gpg --import RPM-GPG-KEY-xcpng
`}</Terminal>

#### Import the XCP-ng 9 public key {#xcp-ng-9-key}

The steps are the same with the XCP-ng 9 Key. Download it:

<Terminal shell title="Import the XCP-ng 9 public key">{`
wget https://xcp-ng.org/RPM-GPG-KEY-xcpng9
`}</Terminal>

Check its fingerprint:

<Terminal shell title="Import the XCP-ng 9 public key">{`
gpg --import --import-options show-only RPM-GPG-KEY-xcpng9
`}</Terminal>

with expected output:
```
pub   rsa4096 2026-11-06 [SC]
      23ACFB8E249DA55F1B9F1465E5F613B9B50196FC
uid                      XCP-ng 9 Key (XCP-ng 9 Official Signing Key) <security@xcp-ng.org>
```

Then import the key:

<Terminal shell title="Import the XCP-ng 9 public key">{`
gpg --import RPM-GPG-KEY-xcpng9
`}</Terminal>

#### Check a downloaded file
The signature for `somefile` is stored in `somefile.asc`. Download both, then:

<Terminal title="Check a downloaded file">{`
gpg --verify somefile.asc somefile
# gpg: Signature made Wed 10 Oct 2018 12:50:06 PM CEST using RSA key ID 3FD3AC9E
# gpg: Good signature from "XCP-ng Key (XCP-ng Official Signing Key) <security@xcp-ng.org>"
# gpg: WARNING: This key is not certified with a trusted signature!
# gpg:          There is no indication that the signature belongs to the owner.
# Primary key fingerprint: 34AC 2EB6 8248 FED6 D076  838A CD75 783A 3FD3 AC9E
`}</Terminal>

Only the date should change depending on the date of signature. **`Good signature`** is what tells us that the verification is successful. The warning is also expected because the signing key itself is not signed and we've not setup a list of trusted sources on the computer, so there's no way for gpg to tell if the key is to be trusted or not.

For a file signed with the XCP-ng 9 Key, gpg names that key and its fingerprint instead.

#### Check an ISO image
In this example we will first check the authenticity of the SHA256SUMS file, then use it to check the integrity of the ISO image. We'll download `xcp-ng-8.3.0-20260806.iso`, `SHA256SUMS` and `SHA256SUMS.asc` from [https://updates.xcp-ng.org/isos/8.3/](https://updates.xcp-ng.org/isos/8.3/) but you can transpose those steps to a newer ISO.

First: import the GPG key if not done already (see above).

Verify the authenticity of the `SHA256SUMS` file.

<Terminal shell title="Check an ISO image">{`
gpg --verify SHA256SUMS.asc SHA256SUMS
`}</Terminal>

Now that we trust the authenticity of the `SHA256SUMS` file, let's check the integrity of the `.iso` file.

<Terminal shell title="Check an ISO image">{`
LC_ALL=C sha256sum -c SHA256SUMS 2>&1 | grep OK
`}</Terminal>

It should display:
```
xcp-ng-8.3.0-20260806.iso: OK
```


#### Check a repository (`.repo`) file
This is exactly the same as for the `.iso` file above: we provided a `SHA256SUMS` and a `SHA256SUMS.asc` file.

First: import the GPG key if not done already. You can follow the steps above, but if you are on an XCP-ng 7.6 or newer, you can take a shortcut because the key file is already on your system: `gpg --import /etc/pki/rpm-gpg/RPM-GPG-KEY-xcpng`

Example with `xcp-ng-8.2.repo`, the most recent repository file published this way:

<Terminal shell title="Check a repository (.repo) file">{`
wget https://updates.xcp-ng.org/8/xcp-ng-8.2.repo -O xcp-ng-8.2.repo
wget https://updates.xcp-ng.org/8/SHA256SUMS -O SHA256SUMS
wget https://updates.xcp-ng.org/8/SHA256SUMS.asc -O SHA256SUMS.asc
`}</Terminal>

Verify the authenticity of the `SHA256SUMS` file.

<Terminal shell title="Check a repository (.repo) file">{`
gpg --verify SHA256SUMS.asc SHA256SUMS
`}</Terminal>

Now that we trust the authenticity of the `SHA256SUMS` file, let's check the integrity of the `.repo` file.

<Terminal shell title="Check a repository (.repo) file">{`
LC_ALL=C sha256sum -c SHA256SUMS 2>&1 | grep OK
`}</Terminal>

It should display:
```
xcp-ng-8.2.repo: OK
```

### About repository metadata and RPMs
Those are signed with the same key, but you don't need to verify them manually: since XCP-ng 7.6, the key is installed directly on the system and used by `yum` and `rpm` each time you update or install packages from the repositories of XCP-ng.

This is defined for each subrepository (`xcp-ng-base`, `xcp-ng-updates`, `xcp-ng-extras`, etc.) by the following variables in `/etc/yum.repos.d/xcp-ng.repo`:
```
gpgcheck=1
repo_gpgcheck=1
gpgkey=file:///etc/pki/rpm-gpg/RPM-GPG-KEY-xcpng
```
* `gpgcheck=1` means that the signature of every RPM that comes from this repository must be verified. Protects against malicious changes to the RPMs on the mirrors.
* `repo_gpgcheck=1` means that the signature of the repository's `repomd.xml` must be verified before using the repository. Protects against malicious changes to the repository metadata, such as metadata that points to an older, security-flawed, signed RPM. It doesn't protect against an older set of metadata, complete and validly signed, served by an outdated or malicious mirror: see [Check that your mirror is up to date](#check-mirror-health).
* `gpgkey` is the URL to the local file containing the GPG public key used for verifying the signatures.

