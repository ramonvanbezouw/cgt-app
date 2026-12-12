import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The Cogito mark: the five petals of the app icon, without its tile, in the accent colour. */
@Component({
  selector: 'app-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="21 20 82 82" aria-hidden="true" focusable="false">
    <g stroke-width="0.6" stroke-linejoin="round">
      <path d="M62.00 59.00 L47.88 36.41 Q42.39 27.62 62.00 22.00 Q81.61 27.62 76.12 36.41 Z" />
      <path d="M64.85 61.07 L81.98 40.67 Q88.64 32.73 100.04 49.64 Q100.75 70.02 90.70 67.52 Z" />
      <path d="M63.76 64.43 L88.46 74.41 Q98.07 78.29 85.51 94.36 Q66.34 101.34 65.62 91.00 Z" />
      <path d="M60.24 64.43 L58.38 91.00 Q57.66 101.34 38.49 94.36 Q25.93 78.29 35.54 74.41 Z" />
      <path d="M59.15 61.07 L33.30 67.52 Q23.25 70.02 23.96 49.64 Q35.36 32.73 42.02 40.67 Z" />
    </g>
  </svg>`,
  styles: `
    :host {
      display: inline-flex;
    }
    svg {
      width: 28px;
      height: 28px;
      fill: var(--mark, var(--acc));
      stroke: var(--mark, var(--acc));
    }
  `,
})
export class AppMark {}
