import { afterNextRender, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { About } from '../about.ts';
import { Film } from '../film/film.ts';
import { Command } from '../parts/command.ts';
import { DATE, DOWNLOADS, FULL_FOLDER, NAMES, READY, SUMS, systemOf, VERSION } from '../release.ts';
import type { System } from '../release.ts';

const unix = (file: string) => `curl -LO ${FULL_FOLDER}${file}
tar -xzf ${file}
cd geethdb-${VERSION}
./geethdb init`;

const STEPS: Record<System, { commands: string; note: string }> = {
  windows: {
    commands: `curl.exe -LO ${FULL_FOLDER}geethdb-windows-x64.zip
Expand-Archive geethdb-windows-x64.zip .
cd geethdb-${VERSION}
.\\geethdb.exe init`,
    note: `The program is not signed yet. If you load it with a browser, Windows can say that it protected your PC, because
      it does not know who has made it. With these lines it usually does not ask. Compare the checksum below either way:
      it shows that you have the same file as everybody else.`,
  },
  linux: {
    commands: unix('geethdb-linux-x64.tar.gz'),
    note: `The program runs on every Linux with glibc 2.28 or later, such as Ubuntu 20.04, Debian 10 and RHEL 8. For an ARM
      processor, put arm64 in the place of x64.`,
  },
  mac: {
    commands: unix('geethdb-mac-arm64.tar.gz'),
    note: `For a Mac with an Intel chip, put x64 in the place of arm64. If you have loaded the file with a browser, macOS
      refuses to open it, because Apple does not know it. This line allows it: xattr -d com.apple.quarantine geethdb`,
  },
};

@Component({
  selector: 'gd-downloads',
  imports: [Command, Film, RouterLink],
  template: `
    <div class="film strip" gdFilm>
      <div class="stage" aria-hidden="true"><canvas></canvas></div>
      <section class="hot" data-shape="drum" data-side="0.5">
        <div class="say">
          <h1>Download geethdb</h1>
          <p class="lead">Version {{ version }}{{ date ? ', ' + date : '' }}. One program with everything in it, geeth navigator too.
            There is nothing else to install.</p>
        </div>
      </section>
    </div>
    <section class="page downloads">
      @if (!ready) {
        <p class="notice" role="note"><strong>The program is not online yet.</strong> The files below are placeholders.</p>
      }
      <div class="wide">
        <table>
          <thead>
            <tr><th>System</th><th>Processor</th><th>Size</th><th>Download</th></tr>
          </thead>
          <tbody>
            @for (one of downloads; track one.file) {
              <tr [class.yours]="one.system === yours()">
                <th scope="row">{{ one.name }}</th>
                <td>{{ one.chip }}</td>
                <td>{{ one.bytes ? size(one.bytes) : '' }}</td>
                <td>
                  @if (one.there) {
                    <a class="button" [href]="one.link">{{ one.file }}</a>
                  } @else {
                    Not yet
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <h2 id="first">The first minute</h2>
      <div class="tabs" role="group" aria-label="Your system">
        @for (system of systems; track system) {
          <button type="button" [attr.aria-pressed]="system === chosen()" (click)="picked.set(system)">{{ names[system] }}</button>
        }
      </div>
      <gd-command [text]="steps().commands" />
      <p>{{ steps().note }}</p>
      <p>The last line makes your first database and shows its key. Write the key down. Then go on with
        <a routerLink="/docs/getting-started">Getting started</a>.</p>

      <h2 id="checksums">Checksums</h2>
      @if (hasSums) {
        <p>The SHA-256 of each file. <code>Get-FileHash FILE</code> shows it on Windows, <code>sha256sum FILE</code> on Linux and
          <code>shasum -a 256 FILE</code> on a Mac.</p>
        <dl class="sums">
          @for (one of there; track one.file) {
            <dt>{{ one.file }}</dt>
            <dd><code>{{ one.sha256 }}</code></dd>
          }
        </dl>
      } @else {
        <p>The file <a [href]="sums">SHA256SUMS</a> beside the downloads has the SHA-256 of each of them.</p>
      }

      <h2 id="before">Before you rely on it</h2>
      <p>geethdb is young. No expert from outside has checked its security, and it has not been through a power
        cut of a real computer. Do not keep the only copy of anything important in it.
        <a routerLink="/docs/files">geethdb export</a> writes one that you can read without geethdb.</p>
    </section>
  `,
})
export class Downloads {
  protected readonly version = VERSION;
  protected readonly date = DATE;
  protected readonly ready = READY;
  protected readonly sums = SUMS;
  protected readonly downloads = DOWNLOADS;
  protected readonly there = DOWNLOADS.filter((one) => one.there);
  protected readonly hasSums = this.there.every((one) => one.sha256);
  protected readonly names = NAMES;
  protected readonly systems = (['windows', 'linux', 'mac'] as const).filter((system) => this.there.some((one) => one.system === system));
  protected readonly yours = signal<System | null>(null);
  protected readonly picked = signal<System | null>(null);
  protected readonly chosen = computed(() => {
    const wanted = this.picked() ?? this.yours();
    return wanted && this.systems.includes(wanted) ? wanted : this.systems[0]!;
  });
  protected readonly steps = computed(() => STEPS[this.chosen()]);

  constructor() {
    const text = 'Get geethdb for Windows 10 and 11, Linux and macOS, on Intel, AMD, ARM and Apple chips. One program with everything in it, nothing else to install.';
    inject(About).set('Download geethdb for Windows, Linux and Mac', text, 'downloads/');
    afterNextRender(() => this.yours.set(systemOf(navigator.userAgent)));
  }

  protected size(bytes: number): string {
    return `${(bytes / 1e6).toFixed(1)} MB`;
  }
}
