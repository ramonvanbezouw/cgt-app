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
  ArrowDownToDot,
  NotebookPen,
  CalendarHeart,
  Pin,
  PinOff,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Eye,
  Info,
  FlaskConical,
  HardDriveDownload,
  HardDriveUpload,
  HeartHandshake,
  House,
  IconNode,
  Languages,
  Layers,
  List,
  LockKeyhole,
  MapPin,
  Milestone,
  Palette,
  Bell,
  Footprints,
  ShieldCheck,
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
const ICONS: Record<string, IconNode> = {
  home: House,
  fiveG: Layers,
  challenge: Scale,
  experiment: FlaskConical,
  outcome: Eye,
  arrow: ArrowDownToDot,
  log: NotebookPen,
  circle: Target,
  mood: CalendarHeart,
  trail: Route,
  helpNeeded: HeartHandshake,
  pin: LockKeyhole,
  pinned: Pin,
  unpin: PinOff,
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
  info: Info,
  search: Search,
  list: List,
  appearance: Palette,
  steps: Milestone,
  situation: MapPin,
  behaviour: Footprints,
  reminder: Bell,
  privacy: ShieldCheck,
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
