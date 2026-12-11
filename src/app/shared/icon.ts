import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Renderer2,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import {
  CalendarHeart,
  Pin,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Eye,
  FlaskConical,
  HardDriveDownload,
  HardDriveUpload,
  HeartHandshake,
  IconNode,
  Languages,
  Layers,
  List,
  LockKeyhole,
  Pencil,
  Plus,
  RotateCcw,
  Route,
  Scale,
  Search,
  Settings,
  Share,
  Smartphone,
  SunMoon,
  Target,
  Timer,
  Trash2,
  X,
} from 'lucide';

/**
 * One icon per part of the app, from Lucide (ISC licence, bundled, no network). Each tool keeps
 * the same icon everywhere it shows: tabs, cards, lists and settings. Feelings have no icon; they
 * carry their own shape.
 */
/** The five petals of the app icon as an outline, for the Overzicht tab. */
const MARK: IconNode = [
  ['path', { d: 'M12.00 11.16 L8.56 5.65 Q7.22 3.51 12.00 2.14 Q16.78 3.51 15.44 5.65Z' }],
  ['path', { d: 'M13.22 12.05 L17.40 7.07 Q19.02 5.13 21.80 9.26 Q21.97 14.23 19.52 13.62Z' }],
  ['path', { d: 'M12.75 13.48 L18.78 15.92 Q21.12 16.86 18.06 20.78 Q13.38 22.48 13.21 19.96Z' }],
  ['path', { d: 'M11.25 13.48 L10.79 19.96 Q10.62 22.48 5.94 20.78 Q2.88 16.86 5.22 15.92Z' }],
  ['path', { d: 'M10.78 12.05 L4.48 13.62 Q2.03 14.23 2.20 9.26 Q4.98 5.13 6.60 7.07Z' }],
];

const ICONS: Record<string, IconNode> = {
  home: MARK,
  fiveG: Layers,
  challenge: Scale,
  experiment: FlaskConical,
  outcome: Eye,
  circle: Target,
  mood: CalendarHeart,
  trail: Route,
  helpNeeded: HeartHandshake,
  pin: LockKeyhole,
  pinned: Pin,
  autoLock: Timer,
  backup: HardDriveDownload,
  restore: HardDriveUpload,
  theme: SunMoon,
  language: Languages,
  install: Smartphone,
  reset: RotateCcw,
  plus: Plus,
  edit: Pencil,
  trash: Trash2,
  cog: Settings,
  back: ChevronLeft,
  next: ChevronRight,
  down: ChevronDown,
  close: X,
  share: Share,
  help: CircleHelp,
  search: Search,
  list: List,
};

const SVG_NS = 'http://www.w3.org/2000/svg';

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg
    #svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  ></svg>`,
  styles: `
    :host {
      display: inline-flex;
      flex-shrink: 0;
    }
    svg {
      width: var(--icon-size, 24px);
      height: var(--icon-size, 24px);
    }
  `,
})
export class Icon {
  readonly name = input.required<string>();
  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  private readonly renderer = inject(Renderer2);

  constructor() {
    effect(() => {
      const svg = this.svg().nativeElement;
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      for (const [tag, attrs] of ICONS[this.name()] ?? []) {
        const el = this.renderer.createElement(tag, SVG_NS) as SVGElement;
        for (const [k, v] of Object.entries(attrs)) {
          if (v !== undefined) this.renderer.setAttribute(el, k, String(v));
        }
        this.renderer.appendChild(svg, el);
      }
    });
  }
}
