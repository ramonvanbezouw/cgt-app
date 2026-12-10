import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Builds a gear outline with clearly separate teeth (so it doesn't read as a sun). */
function gearPath(): string {
  const teeth = 8;
  const rOuter = 10;
  const rInner = 7.6;
  const pts: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const w = Math.PI / teeth / 1.6;
    const seq: [number, number][] = [
      [rInner, a - w * 1.35],
      [rOuter, a - w * 0.75],
      [rOuter, a + w * 0.75],
      [rInner, a + w * 1.35],
    ];
    for (const [r, t] of seq)
      pts.push(`${(12 + r * Math.sin(t)).toFixed(2)} ${(12 - r * Math.cos(t)).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}

const PATHS: Record<string, string> = {
  cog: gearPath() + ' M15 12 A3 3 0 1 1 9 12 A3 3 0 1 1 15 12 Z',
  home: 'M4 11 L12 4 L20 11 M6 9.5 V20 H18 V9.5',
  list: 'M9 6 H20 M9 12 H20 M9 18 H20 M4.5 6 H5 M4.5 12 H5 M4.5 18 H5',
  challenge: 'M4 5 H20 V16 H11 L6 20 V16 H4 Z M9 10.5 H15',
  circle:
    'M21 12 A9 9 0 1 1 3 12 A9 9 0 1 1 21 12 Z M17 12 A5 5 0 1 1 7 12 A5 5 0 1 1 17 12 Z M13.5 12 A1.5 1.5 0 1 1 10.5 12 A1.5 1.5 0 1 1 13.5 12 Z',
  back: 'M15 5 L8 12 L15 19',
  close: 'M6 6 L18 18 M18 6 L6 18',
  share: 'M8.5 9 H6 V20 H18 V9 H15.5 M12 3.5 V14 M8.5 7 L12 3.5 L15.5 7',
  plus: 'M12 5 V19 M5 12 H19',
  help: 'M21 12 A9 9 0 1 1 3 12 A9 9 0 1 1 21 12 Z M9.5 9.5 A2.5 2.5 0 1 1 12 12 V13.5 M12 17 V17.2',
  edit: 'M4 20 H8 L19 9 L15 5 L4 16 Z M13 7 L17 11',
  trash: 'M4 7 H20 M9 7 V4 H15 V7 M6 7 L7 20 H17 L18 7',
  quick: 'M13 3 L5 14 H11 L10 21 L19 9 H13 Z',
  search: 'M16 10.5 A5.5 5.5 0 1 1 5 10.5 A5.5 5.5 0 1 1 16 10.5 Z M15 15 L20 20',
};

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path [attr.d]="d()" />
  </svg>`,
  styles: `
    :host {
      display: inline-flex;
    }
    svg {
      width: var(--icon-size, 24px);
      height: var(--icon-size, 24px);
    }
  `,
})
export class Icon {
  readonly name = input.required<string>();
  protected readonly d = computed(() => PATHS[this.name()] ?? '');
}
