import { COLOR_CSS, ELEVATION_CSS, LAYOUT_CSS } from '../styles/index.js';
import { WACTElement } from './wact-element.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${ELEVATION_CSS}
    ${LAYOUT_CSS}

    :host {
      --wact-comp-nav-container-color:  var(--wact-sys-color-nav);
      --wact-comp-nav-container-height: var(--wact-ref-layout-vh-10);
      --wact-comp-nav-container-zindex: var(--wact-sys-zindex-sticky);
    }

    .navbar-wrapper {
      height: var(--wact-comp-nav-container-height);
      background-color: var(--wact-comp-nav-container-color);
      display: flex;
      text-align: center;
      align-items: center;
      justify-content: center;
      position: sticky;
      top: 0;
      left: 0;
      right: 0;
      width: var(--wact-sys-layout-fit-container);
      z-index: var(--wact-comp-nav-container-zindex);
    }
    ::slotted(img) {
      max-height: var(--wact-sys-layout-fit-container);
      object-fit: contain;
    }
  </style>
  <nav id="navbar-wrapper" class="navbar-wrapper">
    <slot></slot>
  </nav>
`;

export class WACTNav extends WACTElement {
  static readonly tagName = 'wact-nav' as const;

  constructor() {
    super(template);
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this.resolveReady();
  }
}
