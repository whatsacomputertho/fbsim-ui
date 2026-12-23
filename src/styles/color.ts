const REF_COLOR_CSS = `
:host {
  /* Primary family (navy-to-white blue) */
  --wact-ref-palette-primary5:  #020210;
  --wact-ref-palette-primary10: #11111f;
  --wact-ref-palette-primary17: #16213e;
  --wact-ref-palette-primary20: #1a1a2e;
  --wact-ref-palette-primary21: #1c2a4e;
  --wact-ref-palette-primary23: #22223a;
  --wact-ref-palette-primary25: #21325d;
  --wact-ref-palette-primary28: #162267;
  --wact-ref-palette-primary30: #2c4494;
  --wact-ref-palette-primary32: #2f2f3f;
  --wact-ref-palette-primary35: #3c54a4;
  --wact-ref-palette-primary37: #3a3a4e;
  --wact-ref-palette-primary40: #3a58b0;
  --wact-ref-palette-primary43: #3f3f4f;
  --wact-ref-palette-primary45: #4c64b4;
  --wact-ref-palette-primary47: #4f4f5f;
  --wact-ref-palette-primary50: #4a68c0;
  --wact-ref-palette-primary60: #5a78d0;
  --wact-ref-palette-primary70: #7b9ef5;
  --wact-ref-palette-primary78: #b8c8ff;
  --wact-ref-palette-primary79: #b8bce0;
  --wact-ref-palette-primary81: #c5c8de;
  --wact-ref-palette-primary82: #d0d0d8;
  --wact-ref-palette-primary84: #cfd2e8;
  --wact-ref-palette-primary88: #dde0ed;
  --wact-ref-palette-primary91: #e8eaf6;
  --wact-ref-palette-primary93: #e8e8f0;
  --wact-ref-palette-primary95: #f0f0f5;
  --wact-ref-palette-primary99: #ffffff;

  /* Neutral family (pure grays) */
  --wact-ref-palette-neutral12:  #1f1f1f;
  --wact-ref-palette-neutral16:  #282828;
  --wact-ref-palette-neutral20:  #333333;
  --wact-ref-palette-neutral22:  #383838;
  --wact-ref-palette-neutral27:  #444444;
  --wact-ref-palette-neutral34:  #555555;
  --wact-ref-palette-neutral40:  #666666;
  --wact-ref-palette-neutral50:  #808080;
  --wact-ref-palette-neutral60:  #999999;
  --wact-ref-palette-neutral74:  #bbbbbb;
  --wact-ref-palette-neutral75:  #c0c0c0;
  --wact-ref-palette-neutral80:  #cccccc;
  --wact-ref-palette-neutral83:  #d3d3d3;
  --wact-ref-palette-neutral100: #ffffff;

  /* Error family (reds) */
  --wact-ref-palette-error10: #3a1a1a;
  --wact-ref-palette-error20: #800000;
  --wact-ref-palette-error25: #8b0000;
  --wact-ref-palette-error30: #a00000;
  --wact-ref-palette-error38: #c00000;
  --wact-ref-palette-error40: #cc0000;
  --wact-ref-palette-error70: #ff6666;
  --wact-ref-palette-error90: #ffe6e6;

  /* Tertiary family (gold/yellow) */
  --wact-ref-palette-tertiary36: #b8860b;
  --wact-ref-palette-tertiary40: #c5a200;
  --wact-ref-palette-tertiary82: #ffd700;

  /* Grade family (rating bands, F to A: red, orange, amber, lime, green) */
  --wact-ref-palette-green40:  #2e7d32;
  --wact-ref-palette-green70:  #66bb6a;
  --wact-ref-palette-lime65:   #7cb342;
  --wact-ref-palette-lime78:   #9ccc65;
  --wact-ref-palette-amber70:  #f9a825;
  --wact-ref-palette-amber80:  #ffca28;
  --wact-ref-palette-orange55: #ef6c00;
  --wact-ref-palette-orange72: #ffa726;
  --wact-ref-palette-red45:    #c62828;
  --wact-ref-palette-red62:    #ef5350;

  /* Field family (green turf & on-field elements) */
  --wact-ref-palette-field40:      #2d7a2d;
  --wact-ref-palette-field-on:     rgba(255, 255, 255, 0.60);
  --wact-ref-palette-field-line:   rgba(255, 255, 255, 0.30);
  --wact-ref-palette-field-label:  rgba(255, 255, 255, 0.50);

  /* Ball family (football) */
  --wact-ref-palette-ball60:       #8b4513;
  --wact-ref-palette-ball-outline: #ffffff;

  /* Overlay family (transparent / black semi-transparent) */
  --wact-ref-palette-transparent0:  transparent;
  --wact-ref-palette-transparent20: rgba(0, 0, 0, 0.20);
  --wact-ref-palette-transparent50: rgba(0, 0, 0, 0.50);
  --wact-ref-palette-transparent70: rgba(0, 0, 0, 0.70);

  /* Result family (win / lose / tie states) */
  --wact-ref-palette-success-overlay: rgba(0,  63,  0,  0.70);
  --wact-ref-palette-success-border:  #00ff00;
  --wact-ref-palette-defeat-overlay:  rgba(63,  0,  0,  0.70);
  --wact-ref-palette-defeat-border:   #ff0000;
}
`;

const SYS_COLOR_CSS = `
:host {
  /* Navigation: the bar and sidebar, their items, and the current item. Text meets 4.5:1. */
  --wact-sys-color-nav:                            var(--wact-ref-palette-primary28);
  --wact-sys-color-nav-hover:                      var(--wact-ref-palette-primary25);
  --wact-sys-color-nav-current:                    var(--wact-ref-palette-primary30);
  --wact-sys-color-on-nav:                         var(--wact-ref-palette-primary99);
  --wact-sys-color-on-nav-variant:                 var(--wact-ref-palette-neutral80);

  /* Page / Background */
  --wact-sys-color-background:                     var(--wact-ref-palette-primary99);
  --wact-sys-color-on-background:                  var(--wact-ref-palette-primary20);

  /* Surface */
  --wact-sys-color-surface:                        var(--wact-ref-palette-primary95);
  --wact-sys-color-surface-raised:                 var(--wact-ref-palette-primary91);
  --wact-sys-color-surface-recessed:               var(--wact-ref-palette-primary84);
  --wact-sys-color-surface-recessed-hover:         var(--wact-ref-palette-primary81);
  --wact-sys-color-surface-recessed-pressed:       var(--wact-ref-palette-primary79);
  --wact-sys-color-surface-container-hover:        var(--wact-ref-palette-primary93);
  --wact-sys-color-surface-container-pressed:      var(--wact-ref-palette-primary88);
  /* Alternate table rows */
  --wact-sys-color-surface-alternate:              var(--wact-ref-palette-primary91);
  --wact-sys-color-on-surface:                     var(--wact-ref-palette-primary20);
  --wact-sys-color-on-surface-variant:             var(--wact-ref-palette-neutral34);
  --wact-sys-color-on-surface-muted:               var(--wact-ref-palette-neutral60);
  /* Lighter than variant but still 4.5:1 on surfaces: secondary text that is not disabled. */
  --wact-sys-color-on-surface-subtle:              var(--wact-ref-palette-neutral40);

  /* Image / logo overlays */
  --wact-sys-color-surface-image-overlay-heavy:    var(--wact-ref-palette-transparent70);
  --wact-sys-color-surface-image-overlay-medium:   var(--wact-ref-palette-transparent50);
  --wact-sys-color-surface-image-overlay-light:    var(--wact-ref-palette-transparent20);
  --wact-sys-color-on-image-overlay:               var(--wact-ref-palette-primary99);

  /* Interactive (neutral buttons, speed controls) */
  --wact-sys-color-interactive:                    var(--wact-ref-palette-primary88);
  --wact-sys-color-interactive-hover:              var(--wact-ref-palette-primary84);
  --wact-sys-color-interactive-active:             var(--wact-ref-palette-primary79);

  /* Primary action (accent buttons) */
  --wact-sys-color-primary:                        var(--wact-ref-palette-primary40);
  --wact-sys-color-primary-hover:                  var(--wact-ref-palette-primary50);
  --wact-sys-color-primary-active:                 var(--wact-ref-palette-primary60);
  --wact-sys-color-primary-surface-hover:          var(--wact-ref-palette-primary35);
  --wact-sys-color-primary-surface-pressed:        var(--wact-ref-palette-primary30);
  --wact-sys-color-on-primary:                     var(--wact-ref-palette-primary99);

  /* Link text (primary is a fill colour and too dark for text in dark mode) */
  --wact-sys-color-link:                           var(--wact-ref-palette-primary40);

  /* Tertiary (gold/highlight/possession) */
  --wact-sys-color-tertiary:                       var(--wact-ref-palette-tertiary40);
  --wact-sys-color-tertiary-status:                var(--wact-ref-palette-tertiary36);
  --wact-sys-color-on-tertiary:                    var(--wact-ref-palette-primary20);

  /* Destructive */
  --wact-sys-color-destructive:                    var(--wact-ref-palette-error40);
  --wact-sys-color-destructive-hover:              var(--wact-ref-palette-error30);
  --wact-sys-color-destructive-active:             var(--wact-ref-palette-error20);
  --wact-sys-color-on-destructive:                 var(--wact-ref-palette-primary99);

  /* Error */
  --wact-sys-color-error:                          var(--wact-ref-palette-error40);
  --wact-sys-color-error-container:                var(--wact-ref-palette-error90);
  --wact-sys-color-on-error-container:             var(--wact-ref-palette-error40);

  /* Outline / Borders */
  --wact-sys-color-outline:                        var(--wact-ref-palette-neutral80);
  --wact-sys-color-outline-variant:                var(--wact-ref-palette-neutral74);
  --wact-sys-color-outline-field:                  var(--wact-ref-palette-neutral60);
  --wact-sys-color-outline-card:                   var(--wact-ref-palette-primary82);

  /* Feedback Ribbon */
  --wact-sys-color-feedback:                       var(--wact-ref-palette-neutral83);
  --wact-sys-color-feedback-progress:              var(--wact-ref-palette-neutral75);
  --wact-sys-color-feedback-accent:                var(--wact-ref-palette-error38);
  /* Tone accents: the bar beside the words, never the only sign of the tone. */
  --wact-sys-color-feedback-error:                 var(--wact-ref-palette-error38);
  --wact-sys-color-feedback-warning:               var(--wact-ref-palette-amber70);
  --wact-sys-color-feedback-info:                  var(--wact-ref-palette-primary50);
  --wact-sys-color-feedback-success:               var(--wact-ref-palette-green40);
  --wact-sys-color-feedback-locked:                var(--wact-ref-palette-neutral50);
  --wact-sys-color-feedback-icon:                  var(--wact-ref-palette-neutral34);

  /* Tooltip */
  --wact-sys-color-tooltip-container:              var(--wact-ref-palette-neutral34);
  --wact-sys-color-on-tooltip:                     var(--wact-ref-palette-primary99);

  /* Overlay (generic dark scrim) */
  --wact-sys-color-overlay:                        var(--wact-ref-palette-transparent70);

  /* Field */
  --wact-sys-color-field:                          var(--wact-ref-palette-field40);
  --wact-sys-color-on-field:                       var(--wact-ref-palette-field-on);
  --wact-sys-color-field-line:                     var(--wact-ref-palette-field-line);
  --wact-sys-color-field-label:                    var(--wact-ref-palette-field-label);

  /* Ball */
  --wact-sys-color-ball:                           var(--wact-ref-palette-ball60);
  --wact-sys-color-on-ball:                        var(--wact-ref-palette-ball-outline);

  /* Game result states (win / lose / tie) */
  --wact-sys-color-win-overlay:                    var(--wact-ref-palette-success-overlay);
  --wact-sys-color-win-outline:                    var(--wact-ref-palette-success-border);
  --wact-sys-color-lose-overlay:                   var(--wact-ref-palette-defeat-overlay);
  --wact-sys-color-lose-outline:                   var(--wact-ref-palette-defeat-border);
  --wact-sys-color-tie-overlay:                    var(--wact-ref-palette-transparent70);
  --wact-sys-color-tie-outline:                    var(--wact-ref-palette-neutral50);

  /* Transparent */
  --wact-sys-color-transparent:                    var(--wact-ref-palette-transparent0);

  /* Grade bands (rating fields). Text on each meets 4.5:1. */
  --wact-sys-color-grade-a:                        var(--wact-ref-palette-green40);
  --wact-sys-color-grade-b:                        var(--wact-ref-palette-lime65);
  --wact-sys-color-grade-c:                        var(--wact-ref-palette-amber70);
  --wact-sys-color-grade-d:                        var(--wact-ref-palette-orange55);
  --wact-sys-color-grade-f:                        var(--wact-ref-palette-red45);
  --wact-sys-color-on-grade-a:                     var(--wact-ref-palette-neutral100);
  --wact-sys-color-on-grade-b:                     var(--wact-ref-palette-neutral12);
  --wact-sys-color-on-grade-c:                     var(--wact-ref-palette-neutral12);
  --wact-sys-color-on-grade-d:                     var(--wact-ref-palette-neutral12);
  --wact-sys-color-on-grade-f:                     var(--wact-ref-palette-neutral100);
}

/* ── Dark mode ─────────────────────────────────────────────────────────────── */
@media (prefers-color-scheme: dark) {
  :host {
    --wact-sys-color-nav:                            var(--wact-ref-palette-primary5);
    --wact-sys-color-nav-hover:                      var(--wact-ref-palette-primary17);
    --wact-sys-color-nav-current:                    var(--wact-ref-palette-primary25);
    --wact-sys-color-background:                     var(--wact-ref-palette-primary10);
    --wact-sys-color-on-background:                  var(--wact-ref-palette-primary99);
    --wact-sys-color-surface:                        var(--wact-ref-palette-primary20);
    --wact-sys-color-surface-raised:                 var(--wact-ref-palette-primary20);
    --wact-sys-color-surface-recessed:               var(--wact-ref-palette-primary17);
    --wact-sys-color-surface-recessed-hover:         var(--wact-ref-palette-primary21);
    --wact-sys-color-surface-recessed-pressed:       var(--wact-ref-palette-primary25);
    --wact-sys-color-surface-container-hover:        var(--wact-ref-palette-primary23);
    --wact-sys-color-surface-container-pressed:      var(--wact-ref-palette-primary32);
    --wact-sys-color-surface-alternate:              var(--wact-ref-palette-primary23);
    --wact-sys-color-on-surface:                     var(--wact-ref-palette-primary99);
    --wact-sys-color-on-surface-variant:             var(--wact-ref-palette-neutral80);
    --wact-sys-color-on-surface-muted:               var(--wact-ref-palette-neutral40);
    --wact-sys-color-on-surface-subtle:              var(--wact-ref-palette-neutral60);
    --wact-sys-color-interactive:                    var(--wact-ref-palette-primary32);
    --wact-sys-color-interactive-hover:              var(--wact-ref-palette-primary43);
    --wact-sys-color-interactive-active:             var(--wact-ref-palette-primary47);
    --wact-sys-color-primary:                        var(--wact-ref-palette-primary30);
    --wact-sys-color-primary-hover:                  var(--wact-ref-palette-primary35);
    --wact-sys-color-primary-active:                 var(--wact-ref-palette-primary45);
    --wact-sys-color-primary-surface-hover:          var(--wact-ref-palette-primary35);
    --wact-sys-color-primary-surface-pressed:        var(--wact-ref-palette-primary45);
    --wact-sys-color-link:                           var(--wact-ref-palette-primary70);
    --wact-sys-color-tertiary:                       var(--wact-ref-palette-tertiary82);
    --wact-sys-color-tertiary-status:                var(--wact-ref-palette-tertiary82);
    --wact-sys-color-destructive:                    var(--wact-ref-palette-error25);
    --wact-sys-color-destructive-hover:              var(--wact-ref-palette-error30);
    --wact-sys-color-destructive-active:             var(--wact-ref-palette-error40);
    --wact-sys-color-error:                          var(--wact-ref-palette-error70);
    --wact-sys-color-error-container:                var(--wact-ref-palette-error10);
    --wact-sys-color-on-error-container:             var(--wact-ref-palette-error70);
    --wact-sys-color-outline:                        var(--wact-ref-palette-neutral20);
    --wact-sys-color-outline-variant:                var(--wact-ref-palette-neutral20);
    --wact-sys-color-outline-field:                  var(--wact-ref-palette-neutral27);
    --wact-sys-color-outline-card:                   var(--wact-ref-palette-primary37);
    --wact-sys-color-feedback:                       var(--wact-ref-palette-neutral16);
    --wact-sys-color-feedback-progress:              var(--wact-ref-palette-neutral22);
    --wact-sys-color-feedback-error:                 var(--wact-ref-palette-error70);
    --wact-sys-color-feedback-warning:               var(--wact-ref-palette-amber80);
    --wact-sys-color-feedback-info:                  var(--wact-ref-palette-primary70);
    --wact-sys-color-feedback-success:               var(--wact-ref-palette-green70);
    --wact-sys-color-feedback-locked:                var(--wact-ref-palette-neutral60);
    --wact-sys-color-feedback-icon:                  var(--wact-ref-palette-neutral75);
    --wact-sys-color-tooltip-container:              var(--wact-ref-palette-neutral20);
    /* Lighter bands on dark surfaces, all with dark text. */
    --wact-sys-color-grade-a:                        var(--wact-ref-palette-green70);
    --wact-sys-color-grade-b:                        var(--wact-ref-palette-lime78);
    --wact-sys-color-grade-c:                        var(--wact-ref-palette-amber80);
    --wact-sys-color-grade-d:                        var(--wact-ref-palette-orange72);
    --wact-sys-color-grade-f:                        var(--wact-ref-palette-red62);
    --wact-sys-color-on-grade-a:                     var(--wact-ref-palette-neutral12);
    --wact-sys-color-on-grade-f:                     var(--wact-ref-palette-neutral12);
  }
}

/* ── High-contrast (light) ──────────────────────────────────────────────────── */
@media (prefers-contrast: more) {
  :host {
    --wact-sys-color-on-background:                  var(--wact-ref-palette-primary5);
    --wact-sys-color-on-surface:                     var(--wact-ref-palette-primary5);
    --wact-sys-color-on-surface-variant:             var(--wact-ref-palette-neutral16);
    --wact-sys-color-on-surface-muted:               var(--wact-ref-palette-neutral27);
    --wact-sys-color-on-surface-subtle:              var(--wact-ref-palette-neutral27);
    --wact-sys-color-outline:                        var(--wact-ref-palette-neutral27);
    --wact-sys-color-outline-variant:                var(--wact-ref-palette-neutral34);
    --wact-sys-color-outline-field:                  var(--wact-ref-palette-neutral40);
    --wact-sys-color-outline-card:                   var(--wact-ref-palette-primary47);
    --wact-sys-color-primary:                        var(--wact-ref-palette-primary28);
    --wact-sys-color-primary-hover:                  var(--wact-ref-palette-primary35);
    --wact-sys-color-primary-surface-hover:          var(--wact-ref-palette-primary17);
    --wact-sys-color-primary-surface-pressed:        var(--wact-ref-palette-primary10);
    --wact-sys-color-link:                           var(--wact-ref-palette-primary28);
  }
}

/* ── High-contrast (dark) ───────────────────────────────────────────────────── */
@media (prefers-color-scheme: dark) and (prefers-contrast: more) {
  :host {
    --wact-sys-color-on-background:                  var(--wact-ref-palette-primary99);
    --wact-sys-color-on-surface:                     var(--wact-ref-palette-primary99);
    --wact-sys-color-on-surface-variant:             var(--wact-ref-palette-neutral83);
    --wact-sys-color-on-surface-muted:               var(--wact-ref-palette-neutral75);
    --wact-sys-color-on-surface-subtle:              var(--wact-ref-palette-neutral75);
    --wact-sys-color-outline:                        var(--wact-ref-palette-neutral80);
    --wact-sys-color-outline-variant:                var(--wact-ref-palette-neutral74);
    --wact-sys-color-outline-field:                  var(--wact-ref-palette-neutral60);
    --wact-sys-color-outline-card:                   var(--wact-ref-palette-primary82);
    --wact-sys-color-primary-surface-hover:          var(--wact-ref-palette-primary30);
    --wact-sys-color-primary-surface-pressed:        var(--wact-ref-palette-primary35);
    --wact-sys-color-link:                           var(--wact-ref-palette-primary78);
  }
}
`;

export const COLOR_CSS = REF_COLOR_CSS + SYS_COLOR_CSS;
