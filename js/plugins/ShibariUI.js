//=============================================================================
// ShibariUI.js — 「縛り旅」専用：現代的なUI と、旅のシステム
//=============================================================================
/*:
 * @plugindesc 縛り旅：角丸ウィンドウ、名前タグ、場所HUD、章カード、実績、ルートマップ、旅の記録
 * @author Claude
 *
 * @help
 * イベントのスクリプトから:
 *   ShibariUI.hud('DAY 2', '広島・大久野島');
 *   ShibariUI.card('DAY 2', '広島・大久野島', 'うさぎの島'); this.setWaitMode('shibari');
 *   ShibariUI.achieve(7);
 *   ShibariUI.route(3); this.setWaitMode('shibari');
 *   ShibariUI.stats(); this.setWaitMode('shibari');
 * メッセージの1行目が「@名前」なら、その行は名前タグになる。
 */
var ShibariUI = ShibariUI || {};

(function() {
    'use strict';
    var C = ShibariUI.C = {
        accent: '#ff7a3d', accent2: '#ffd23d', teal: '#3dd9c1', text: '#f4f6fb', sub: '#9aa4b8',
        red: '#ff4d6d', line: 'rgba(255,255,255,0.14)', bgTop: 'rgba(32,38,60,0.97)', bgBot: 'rgba(14,17,28,0.97)'
    };
    var FONT = ShibariUI.FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP","Yu Gothic UI","Meiryo",GameFont,sans-serif';
    // 画面：ブラウザでも窓に合わせて拡大縮小する（等倍のままだと、狭い窓で右が切れる）
    Graphics._defaultStretchMode = function() { return true; };
    var P_VAR = 1;              // 進行度
    var ACH_SW = 100;           // 実績 n → スイッチ 100+n
    var V_PACHI = 11, V_CAL = 12, V_KM = 13, V_SHIBARI = 14, V_CAL_EAT = 15;

    function rr(ctx, x, y, w, h, r) {
        r = Math.max(0, Math.min(r, w / 2, h / 2));
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }
    ShibariUI.rr = rr;
    function ease(t) { return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3); }

    //-------------------------------------------------------------------------
    // 太字
    var _mkFont = Bitmap.prototype._makeFontNameText;
    Bitmap.prototype._makeFontNameText = function() {
        return (this.fontBold ? 'bold ' : '') + _mkFont.call(this);
    };

    //-------------------------------------------------------------------------
    // ウィンドウ：角丸・グラデ・細い枠
    Window.prototype._refreshBack = function() {
        var m = this._margin;
        var w = Math.max(1, this._width - m * 2), h = Math.max(1, this._height - m * 2);
        var bitmap = new Bitmap(w, h);
        this._windowBackSprite.bitmap = bitmap;
        this._windowBackSprite.setFrame(0, 0, w, h);
        this._windowBackSprite.move(m, m);
        if (this._width > m * 2 && this._height > m * 2) {
            var ctx = bitmap._context;
            var g = ctx.createLinearGradient(0, 0, 0, h);
            g.addColorStop(0, C.bgTop); g.addColorStop(1, C.bgBot);
            ctx.save(); rr(ctx, 0, 0, w, h, 14); ctx.fillStyle = g; ctx.fill(); ctx.restore();
            bitmap._setDirty();
        }
    };
    Window.prototype._refreshFrame = function() {
        var w = Math.max(1, this._width), h = Math.max(1, this._height), m = this._margin;
        var bitmap = new Bitmap(w, h);
        this._windowFrameSprite.bitmap = bitmap;
        this._windowFrameSprite.setFrame(0, 0, w, h);
        if (w > m * 2 + 2 && h > m * 2 + 2) {
            var ctx = bitmap._context;
            ctx.save();
            rr(ctx, m + 0.5, m + 0.5, w - m * 2 - 1, h - m * 2 - 1, 14);
            ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1; ctx.stroke();
            ctx.restore();
            bitmap._setDirty();
        }
    };
    Window.prototype._refreshCursor = function() {
        var pad = this._padding;
        var x = this._cursorRect.x + pad - this.origin.x;
        var y = this._cursorRect.y + pad - this.origin.y;
        var w = this._cursorRect.width, h = this._cursorRect.height;
        var x2 = Math.max(x, pad), y2 = Math.max(y, pad);
        var ox = x - x2, oy = y - y2;
        var w2 = Math.min(w, this._width - pad - x2), h2 = Math.min(h, this._height - pad - y2);
        var bitmap = new Bitmap(Math.max(1, w2), Math.max(1, h2));
        this._windowCursorSprite.bitmap = bitmap;
        this._windowCursorSprite.setFrame(0, 0, w2, h2);
        this._windowCursorSprite.move(x2, y2);
        if (w > 0 && h > 0 && w2 > 0 && h2 > 0) {
            var ctx = bitmap._context;
            ctx.save();
            rr(ctx, ox + 1, oy + 1, w - 2, h - 2, 9);
            ctx.fillStyle = 'rgba(255,122,61,0.20)'; ctx.fill();
            ctx.strokeStyle = 'rgba(255,122,61,0.95)'; ctx.lineWidth = 2; ctx.stroke();
            rr(ctx, ox + 1, oy + 6, 4, h - 12, 2); ctx.fillStyle = C.accent; ctx.fill();
            ctx.restore();
            bitmap._setDirty();
        }
    };
    Window_Base.prototype.standardFontFace = function() { return FONT; };
    Window_Base.prototype.standardFontSize = function() { return 24; };
    Window_Base.prototype.standardBackOpacity = function() { return 240; };
    var _resetFont = Window_Base.prototype.resetFontSettings;
    Window_Base.prototype.resetFontSettings = function() {
        _resetFont.call(this);
        this.contents.fontBold = false;
        this.contents.outlineColor = 'rgba(0,0,0,0.35)';
        this.contents.outlineWidth = 2;
    };
    Window_Base.prototype.drawFace = function(faceName, faceIndex, x, y, width, height) {
        if (!faceName) return;
        width = width || Window_Base._faceWidth;
        height = height || Window_Base._faceHeight;
        var bitmap = ImageManager.loadFace(faceName);
        var pw = Window_Base._faceWidth, ph = Window_Base._faceHeight;
        var sw = Math.min(width, pw), sh = Math.min(height, ph);
        var dx = Math.floor(x + Math.max(width - pw, 0) / 2);
        var dy = Math.floor(y + Math.max(height - ph, 0) / 2);
        var sx = faceIndex % 4 * pw + (pw - sw) / 2;
        var sy = Math.floor(faceIndex / 4) * ph + (ph - sh) / 2;
        if (!bitmap.isReady() || !bitmap._canvas) { this.contents.blt(bitmap, sx, sy, sw, sh, dx, dy); return; }
        var ctx = this.contents._context;
        ctx.save();
        rr(ctx, dx, dy, sw, sh, 16); ctx.clip();
        var g = ctx.createLinearGradient(0, dy, 0, dy + sh);
        g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(255,122,61,0.18)');
        ctx.fillStyle = g; ctx.fillRect(dx, dy, sw, sh);
        ctx.drawImage(bitmap._canvas, sx, sy, sw, sh, dx, dy, sw, sh);
        ctx.restore();
        this.contents._setDirty();
    };
    Window_Base.prototype.drawGauge = function(x, y, width, rate, color1, color2) {
        var fillW = Math.floor(width * rate), gy = y + this.lineHeight() - 9, gh = 6;
        var ctx = this.contents._context;
        ctx.save();
        rr(ctx, x, gy, width, gh, 3); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
        if (fillW > 0) {
            var g = ctx.createLinearGradient(x, 0, x + width, 0);
            g.addColorStop(0, color1); g.addColorStop(1, color2);
            rr(ctx, x, gy, Math.max(fillW, gh), gh, 3); ctx.fillStyle = g; ctx.fill();
        }
        ctx.restore();
        this.contents._setDirty();
    };
    Window_Base.prototype.drawPill = function(text, x, y, bg, fg, size) {
        var b = this.contents;
        b.fontSize = size || 16; b.fontBold = true;
        var w = Math.ceil(b.measureTextWidth(text)) + 20, h = (size || 16) + 10;
        var ctx = b._context;
        ctx.save(); rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = bg; ctx.fill(); ctx.restore();
        b.textColor = fg; b.outlineWidth = 0;
        b.drawText(text, x, y, w, h, 'center');
        b._setDirty();
        this.resetFontSettings();
        return w;
    };

    //-------------------------------------------------------------------------
    // メッセージ：名前タグ、余白、位置
    Window_Message.prototype.windowWidth = function() { return Graphics.boxWidth - 48; };
    var _wmInit = Window_Message.prototype.initialize;
    Window_Message.prototype.initialize = function() {
        _wmInit.call(this);
        this.x = 24;
        this._speaker = '';
        this._nameTag = new Sprite(new Bitmap(360, 40));
        this._nameTag.visible = false;
        this.addChild(this._nameTag);
    };
    Window_Message.prototype.updatePlacement = function() {
        this._positionType = $gameMessage.positionType();
        if (this._positionType === 0) this.y = 12;
        else if (this._positionType === 1) this.y = (Graphics.boxHeight - this.height) / 2;
        else this.y = Graphics.boxHeight - this.height - 12;
        this._goldWindow.y = this.y > Graphics.boxHeight / 2 ? 12 : Graphics.boxHeight - this._goldWindow.height - 12;
        if (this._nameTag) this._nameTag.y = this._positionType === 0 ? this.height - 6 : -24;
    };
    var _wmStart = Window_Message.prototype.startMessage;
    Window_Message.prototype.startMessage = function() {
        var t = $gameMessage._texts;
        this._speaker = '';
        if (t.length && /^@/.test(t[0])) {
            this._speaker = t[0].slice(1);
            t.shift();
        }
        this.drawNameTag();
        _wmStart.call(this);
    };
    Window_Message.prototype.drawNameTag = function() {
        var b = this._nameTag.bitmap;
        b.clear();
        if (!this._speaker) return;
        b.fontFace = FONT; b.fontSize = 20; b.fontBold = true;
        var w = Math.min(340, Math.ceil(b.measureTextWidth(this._speaker)) + 36);
        var ctx = b._context;
        ctx.save();
        rr(ctx, 2, 4, w, 32, 16);
        ctx.fillStyle = C.accent; ctx.fill();
        ctx.restore();
        b.outlineWidth = 0; b.textColor = '#1a1206';
        b.drawText(this._speaker, 2, 4, w, 32, 'center');
        this._nameTag.x = $gameMessage.faceName() ? 22 : 22;
    };
    var _wmUpdate = Window_Message.prototype.update;
    Window_Message.prototype.update = function() {
        _wmUpdate.call(this);
        if (this._nameTag) this._nameTag.visible = !!this._speaker && this.openness >= 255 && this._background !== 2;
    };

    //-------------------------------------------------------------------------
    // ゲームの状態（セーブに入る）
    ShibariUI.hud = function(day, place) {
        $gameSystem._shDay = day; $gameSystem._shPlace = place;
    };
    ShibariUI.card = function(day, place, sub) {
        ShibariUI.hud(day, place);
        ShibariUI._overlay = new Sprite_ShCard(day, place, sub || '');
    };
    ShibariUI.isBusy = function() { return !!(ShibariUI._overlay && !ShibariUI._overlay.done); };
    var _gi_wait = Game_Interpreter.prototype.updateWaitMode;
    Game_Interpreter.prototype.updateWaitMode = function() {
        if (this._waitMode === 'shibari') {
            if (ShibariUI.isBusy()) return true;
            this._waitMode = '';
            return false;
        }
        return _gi_wait.call(this);
    };

    //-------------------------------------------------------------------------
    // 実績
    ShibariUI.ACH = [null,
        ['台風に負けた', 'フェリーは欠航した。人類は無力だ。'],
        ['ととのった', '湯ラックスのサウナで、ととのった。'],
        ['二万円', '熊本のパチンコで2万円勝った。'],
        ['トカラ断念', '無人島サバイバルは、始まる前に終わった。'],
        ['北へ', '「北に行きましょうか」'],
        ['首が痛い', 'ヘッドレストを外した。7日間後悔した。'],
        ['縛り誕生', 'すき家に行ったら、そのメニュー。一生。'],
        ['運命のじゃんけん', '行き先：青森県・最北端のすき家。'],
        ['兵庫の記憶', '兵庫で何をしたか、誰も覚えていない。'],
        ['客観視', '山形の海で、トカラ用のボートに乗った。'],
        ['最北端', '青森県最北端のすき家で縛りを完遂。'],
        ['限界', '味噌カレー牛乳バターラーメンで肩が震えた。'],
        ['東北は冷たい', '拍手したのは、俺たちだけだった。'],
        ['コポォ', '車内で溺れる人間を初めて見た。'],
        ['神秘', '初めての伊勢は、神秘的だった。'],
        ['財布ロスト', 'オールナイトで財布をなくした。'],
        ['ブチギレ', '旅で唯一、本気で怒った。'],
        ['マシマシ', 'ヤサイマシマシニンニクアブラカラメ。'],
        ['爆発', '四日分が、爆発した。'],
        ['完走', '七日間、約3,800km。大分に帰ってきた。'],
        ['うさぎと話した', '大久野島のうさぎ全員に話しかけた。'],
        ['サバイバル飯', 'カロリーメイトを旅の途中で食べた。'],
        ['聞こえない', '後部座席から3回話しかけた。誰も気づかない。'],
        ['タバコ休憩', 'PAの喫煙所で一服した。'],
        ['寝る子は育つ', '後部座席で5回寝た。']
    ];
    ShibariUI.achCount = function() {
        var n = 0;
        for (var i = 1; i < ShibariUI.ACH.length; i++) if ($gameSwitches.value(ACH_SW + i)) n++;
        return n;
    };
    ShibariUI._toasts = [];
    ShibariUI.achieve = function(id) {
        if (!ShibariUI.ACH[id] || $gameSwitches.value(ACH_SW + id)) return;
        $gameSwitches.setValue(ACH_SW + id, true);
        ShibariUI._toasts.push(id);
    };

    //-------------------------------------------------------------------------
    // 進行度に応じた「今の状態」（メニューに出す）
    ShibariUI.SHIBARI = {1: 'ねぎたま牛丼大盛り＋味噌汁', 2: '牛丼特盛＋味噌汁', 3: 'チーズ牛丼大盛り＋豚汁', 4: 'とろろ牛丼大盛り', 5: '牛丼大盛り＋卵＋味噌汁'};
    ShibariUI.COND = {
        1: [[0, 'ワクワクしている'], [10, '首が痛い'], [50, '後部座席で爆睡'], [110, '何も聞こえない'], [170, '限界'], [250, '財布がない'], [285, '親に感謝'], [320, '満身創痍']],
        2: [[0, '運転する気まんまん'], [50, '運転中'], [110, '眠い'], [170, '限界'], [310, 'タケに借金'], [320, '満身創痍']],
        3: [[0, 'トカラに詳しい'], [40, '北を指さしている'], [170, 'ふっふっふっ'], [190, '様子がおかしい'], [310, '30分で2発'], [320, '満身創痍']],
        4: [[0, 'ボートを抱えている'], [110, 'しゃべりっぱなし'], [170, 'ふっふっふっ'], [215, '溺れかけた'], [320, '満身創痍']],
        5: [[0, 'カロリーメイト係'], [80, '縛りを誓った'], [150, '海鮮が食べたい'], [270, '取り分を計算中'], [310, '龍馬に貸した'], [320, '満身創痍']]
    };
    ShibariUI.condition = function(aid) {
        var p = $gameVariables.value(P_VAR), list = ShibariUI.COND[aid] || [], s = '';
        for (var i = 0; i < list.length; i++) if (p >= list[i][0]) s = list[i][1];
        return s;
    };

    //-------------------------------------------------------------------------
    // HUD（左上の場所表示）とメニューボタン
    function Sprite_ShHud() { this.initialize.apply(this, arguments); }
    Sprite_ShHud.prototype = Object.create(Sprite.prototype);
    Sprite_ShHud.prototype.constructor = Sprite_ShHud;
    Sprite_ShHud.prototype.initialize = function() {
        Sprite.prototype.initialize.call(this, new Bitmap(520, 48));
        this.x = 14; this.y = 12; this._key = null;
    };
    Sprite_ShHud.prototype.update = function() {
        Sprite.prototype.update.call(this);
        var key = ($gameSystem._shDay || '') + '|' + ($gameSystem._shPlace || '');
        if (key !== this._key) { this._key = key; this.redraw(); }
        var hide = $gameMessage.isBusy() && $gameMessage.positionType() === 0;
        this.opacity += (hide || !$gameSystem._shPlace ? -32 : 32);
    };
    Sprite_ShHud.prototype.redraw = function() {
        var b = this.bitmap; b.clear();
        var day = $gameSystem._shDay || '', place = $gameSystem._shPlace || '';
        if (!place) return;
        b.fontFace = FONT; b.outlineWidth = 0;
        b.fontSize = 15; b.fontBold = true;
        var dw = day ? Math.ceil(b.measureTextWidth(day)) + 22 : 0;
        b.fontSize = 18; b.fontBold = true;
        var pw = Math.ceil(b.measureTextWidth(place)) + 26;
        var w = Math.min(516, dw + pw + 6), ctx = b._context;
        ctx.save();
        rr(ctx, 1, 4, w, 38, 19); ctx.fillStyle = 'rgba(14,17,28,0.78)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
        if (day) { rr(ctx, 6, 9, dw - 4, 28, 14); ctx.fillStyle = C.accent; ctx.fill(); }
        ctx.restore();
        if (day) { b.fontSize = 15; b.textColor = '#1a1206'; b.drawText(day, 6, 9, dw - 4, 28, 'center'); }
        b.fontSize = 18; b.textColor = C.text;
        b.drawText(place, dw + 8, 4, pw, 38, 'left');
    };

    function Sprite_ShMenuButton() { this.initialize.apply(this, arguments); }
    Sprite_ShMenuButton.prototype = Object.create(Sprite.prototype);
    Sprite_ShMenuButton.prototype.constructor = Sprite_ShMenuButton;
    Sprite_ShMenuButton.prototype.initialize = function() {
        var s = 52, b = new Bitmap(s, s);
        var ctx = b._context;
        ctx.save();
        ctx.beginPath(); ctx.arc(s / 2, s / 2, s / 2 - 2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(14,17,28,0.78)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = C.text;
        for (var i = 0; i < 3; i++) { rr(ctx, 16, 17 + i * 8, 20, 3, 1.5); ctx.fill(); }
        ctx.restore(); b._setDirty();
        Sprite.prototype.initialize.call(this, b);
        this.x = Graphics.boxWidth - s - 14; this.y = 10;
    };
    Sprite_ShMenuButton.prototype.isTouched = function() {
        if (!this.visible || this.opacity < 128) return false;
        var x = TouchInput.x, y = TouchInput.y;
        return x >= this.x && x < this.x + this.width && y >= this.y && y < this.y + this.height;
    };

    //-------------------------------------------------------------------------
    // 章カード（左下からスライド）
    function Sprite_ShCard() { this.initialize.apply(this, arguments); }
    Sprite_ShCard.prototype = Object.create(Sprite.prototype);
    Sprite_ShCard.prototype.constructor = Sprite_ShCard;
    Sprite_ShCard.prototype.initialize = function(day, place, sub) {
        Sprite.prototype.initialize.call(this, new Bitmap(Graphics.boxWidth, 220));
        this.y = Graphics.boxHeight - 260; this._t = 0; this.done = false;
        var b = this.bitmap, ctx = b._context;
        var g = ctx.createLinearGradient(0, 0, 900, 0);
        g.addColorStop(0, 'rgba(10,12,22,0.92)'); g.addColorStop(0.7, 'rgba(10,12,22,0.6)'); g.addColorStop(1, 'rgba(10,12,22,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 20, 900, 180);
        ctx.fillStyle = C.accent; ctx.fillRect(56, 60, 6, 100);
        b.fontFace = FONT; b.outlineWidth = 0;
        b.fontSize = 20; b.fontBold = true; b.textColor = C.accent;
        b.drawText(day, 80, 50, 600, 30, 'left');
        b.fontSize = 44; b.textColor = C.text;
        b.drawText(place, 78, 80, 820, 56, 'left');
        b.fontSize = 18; b.fontBold = false; b.textColor = C.sub;
        b.drawText(sub, 82, 138, 820, 28, 'left');
        this.opacity = 0;
    };
    Sprite_ShCard.prototype.update = function() {
        Sprite.prototype.update.call(this);
        this._t++;
        var t = this._t;
        if (Input.isTriggered('ok') || TouchInput.isTriggered()) { if (t > 30 && t < 150) this._t = t = 150; }
        if (t < 30) { this.opacity = 255 * ease(t / 30); this.x = -60 * (1 - ease(t / 30)); }
        else if (t < 150) { this.opacity = 255; this.x = 0; }
        else if (t < 180) { this.opacity = 255 * (1 - (t - 150) / 30); this.x = -30 * ((t - 150) / 30); }
        else { this.opacity = 0; this.done = true; }
    };

    //-------------------------------------------------------------------------
    // 実績トースト（右上）
    function Sprite_ShToast() { this.initialize.apply(this, arguments); }
    Sprite_ShToast.prototype = Object.create(Sprite.prototype);
    Sprite_ShToast.prototype.constructor = Sprite_ShToast;
    Sprite_ShToast.prototype.initialize = function() {
        Sprite.prototype.initialize.call(this, new Bitmap(420, 84));
        this._id = 0; this._t = 0; this.opacity = 0;
        this.y = 72;
    };
    Sprite_ShToast.prototype.start = function(id) {
        this._id = id; this._t = 0;
        var a = ShibariUI.ACH[id], b = this.bitmap, ctx = b._context;
        b.clear();
        ctx.save();
        rr(ctx, 2, 2, 414, 78, 16); ctx.fillStyle = 'rgba(14,17,28,0.94)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,210,61,0.75)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.arc(42, 41, 24, 0, Math.PI * 2); ctx.fillStyle = C.accent2; ctx.fill();
        // トロフィー
        ctx.fillStyle = '#3a2400';
        ctx.beginPath(); ctx.moveTo(31, 28); ctx.lineTo(53, 28); ctx.lineTo(50, 42); ctx.quadraticCurveTo(42, 50, 34, 42); ctx.closePath(); ctx.fill();
        ctx.fillRect(40, 45, 4, 6); ctx.fillRect(34, 51, 16, 4);
        ctx.restore();
        b.fontFace = FONT; b.outlineWidth = 0;
        b.fontSize = 14; b.fontBold = true; b.textColor = C.accent2;
        b.drawText('実績解除  ' + ShibariUI.achCount() + ' / ' + (ShibariUI.ACH.length - 1), 78, 8, 330, 22, 'left');
        b.fontSize = 21; b.textColor = C.text;
        b.drawText(a[0], 78, 28, 330, 28, 'left');
        b.fontSize = 14; b.fontBold = false; b.textColor = C.sub;
        b.drawText(a[1], 78, 54, 330, 22, 'left');
        AudioManager.playSe({name: 'Item3', volume: 70, pitch: 120, pan: 0});
    };
    Sprite_ShToast.prototype.update = function() {
        Sprite.prototype.update.call(this);
        if (!this._id) {
            if (ShibariUI._toasts.length) this.start(ShibariUI._toasts.shift());
            else { this.opacity = 0; return; }
        }
        var t = ++this._t, X = Graphics.boxWidth - 434;
        if (t < 20) { this.opacity = 255 * ease(t / 20); this.x = X + 60 * (1 - ease(t / 20)); }
        else if (t < 170) { this.opacity = 255; this.x = X; }
        else if (t < 190) { this.opacity = 255 * (1 - (t - 170) / 20); this.x = X + 40 * ((t - 170) / 20); }
        else { this._id = 0; this.opacity = 0; }
    };

    //-------------------------------------------------------------------------
    // ルートマップ
    ShibariUI.CITIES = {"oita": [578.5, 413.4, "大分"], "kumamoto": [546.1, 432.8, "熊本"], "okunoshima": [628.2, 366.4, "広島・大久野島"], "hyogo": [689.9, 343.9, "兵庫"], "yamagata": [874.8, 171.9, "山形"], "aomori": [907.6, 79.9, "青森"], "sendai": [912.2, 192.1, "仙台"], "tokyo": [872.6, 306.1, "首都高"], "ise": [763.0, 359.8, "伊勢"], "kyoto": [728.4, 335.6, "京都"], "osaka": [719.1, 351.8, "大阪"]};
    // 区間: [from, to, km, 'DAY n', '見出し']
    ShibariUI.LEGS = [
        ['oita', 'kumamoto', 150, 'DAY 1', '大分 → 熊本（鹿児島に行くはずだった）'],
        ['kumamoto', 'okunoshima', 350, 'DAY 2', '熊本 → 広島'],
        ['okunoshima', 'hyogo', 250, 'DAY 2', '広島 → 兵庫'],
        ['hyogo', 'yamagata', 760, 'DAY 3', '兵庫 → 山形（夜通し）'],
        ['yamagata', 'aomori', 300, 'DAY 3', '山形 → 青森'],
        ['aomori', 'sendai', 360, 'DAY 3', '青森 → 仙台'],
        ['sendai', 'tokyo', 350, 'DAY 4', '仙台 → 首都高'],
        ['tokyo', 'ise', 450, 'DAY 4', '首都高 → 伊勢'],
        ['ise', 'kyoto', 150, 'DAY 4', '伊勢 → 京都'],
        ['kyoto', 'osaka', 50, 'DAY 6', '京都 → 大阪'],
        ['osaka', 'oita', 600, 'DAY 7', '大阪 → 大分']
    ];
    function Sprite_ShRoute() { this.initialize.apply(this, arguments); }
    Sprite_ShRoute.prototype = Object.create(Sprite.prototype);
    Sprite_ShRoute.prototype.constructor = Sprite_ShRoute;
    Sprite_ShRoute.prototype.initialize = function(leg) {
        Sprite.prototype.initialize.call(this);
        this._leg = leg; this._t = 0; this.done = false;
        this._base = new Sprite(ImageManager.loadPicture('route_base'));
        this.addChild(this._base);
        this._layer = new Sprite(new Bitmap(Graphics.boxWidth, Graphics.boxHeight));
        this.addChild(this._layer);
        this.opacity = 0;
        var km = 0;
        for (var i = 0; i <= leg; i++) km += ShibariUI.LEGS[i][2];
        this._kmTotal = km; this._kmLeg = ShibariUI.LEGS[leg][2];
        AudioManager.playSe({name: 'Move1', volume: 60, pitch: 80, pan: 0});
    };
    Sprite_ShRoute.prototype.update = function() {
        Sprite.prototype.update.call(this);
        var t = ++this._t;
        if ((Input.isTriggered('ok') || TouchInput.isTriggered()) && t > 20 && t < 200) this._t = t = 200;
        if (t < 20) this.opacity = 255 * (t / 20);
        else if (t < 200) this.opacity = 255;
        else if (t < 224) this.opacity = 255 * (1 - (t - 200) / 24);
        else { this.opacity = 0; this.done = true; return; }
        this.redraw(Math.min(1, Math.max(0, (t - 24) / 100)));
    };
    Sprite_ShRoute.prototype.redraw = function(p) {
        var b = this._layer.bitmap, ctx = b._context, CT = ShibariUI.CITIES, L = ShibariUI.LEGS;
        b.clear();
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        function seg(a, c, k, color, w) {
            var A = CT[a], B = CT[c];
            ctx.beginPath(); ctx.moveTo(A[0], A[1]);
            ctx.lineTo(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k);
            ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
        }
        ctx.shadowColor = 'rgba(255,122,61,0.8)'; ctx.shadowBlur = 12;
        for (var i = 0; i < this._leg; i++) seg(L[i][0], L[i][1], 1, 'rgba(255,122,61,0.75)', 4);
        seg(L[this._leg][0], L[this._leg][1], ease(p), C.accent2, 6);
        ctx.shadowBlur = 0;
        var visited = {};
        for (i = 0; i <= this._leg; i++) { visited[L[i][0]] = 1; if (i < this._leg || p >= 1) visited[L[i][1]] = 1; }
        for (var key in CT) {
            if (!visited[key]) continue;
            var c = CT[key];
            ctx.beginPath(); ctx.arc(c[0], c[1], 6, 0, Math.PI * 2); ctx.fillStyle = C.text; ctx.fill();
            ctx.beginPath(); ctx.arc(c[0], c[1], 10, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2; ctx.stroke();
        }
        // 車の点
        var A = CT[L[this._leg][0]], B = CT[L[this._leg][1]], k = ease(p);
        var cx = A[0] + (B[0] - A[0]) * k, cy = A[1] + (B[1] - A[1]) * k;
        ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fillStyle = '#e8343c'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
        ctx.restore();
        // ラベル
        b.fontFace = FONT; b.outlineWidth = 3; b.outlineColor = 'rgba(10,12,22,0.9)';
        for (key in CT) {
            if (!visited[key]) continue;
            c = CT[key];
            b.fontSize = 15; b.fontBold = true; b.textColor = (key === L[this._leg][1]) ? C.accent2 : C.text;
            b.drawText(c[2], c[0] + 14, c[1] - 12, 200, 24, 'left');
        }
        // 左パネル
        b.outlineWidth = 0;
        var leg = L[this._leg];
        b.fontSize = 18; b.fontBold = true; b.textColor = C.accent;
        b.drawText(leg[3], 56, 132, 360, 28, 'left');
        b.fontSize = 26; b.textColor = C.text;
        b.drawText(leg[4], 56, 162, 420, 36, 'left');
        b.fontSize = 15; b.fontBold = false; b.textColor = C.sub;
        b.drawText('この区間', 56, 222, 200, 22, 'left');
        b.drawText('累計', 56, 300, 200, 22, 'left');
        b.fontSize = 40; b.fontBold = true; b.textColor = C.text;
        var kmLeg = Math.round(this._kmLeg * ease(p)), kmAll = Math.round(this._kmTotal - this._kmLeg + this._kmLeg * ease(p));
        b.drawText('+' + kmLeg.toLocaleString() + ' km', 56, 242, 360, 50, 'left');
        b.drawText(kmAll.toLocaleString() + ' km', 56, 320, 360, 50, 'left');
        b.fontSize = 15; b.fontBold = false; b.textColor = C.sub;
        b.drawText('トカラ列島までの距離：変わらず', 56, 392, 420, 22, 'left');
        b.drawText('タップでとばす', 56, 560, 300, 22, 'left');
    };
    ShibariUI.route = function(leg) {
        $gameVariables.setValue(V_KM, 0);
        var km = 0;
        for (var i = 0; i <= leg; i++) km += ShibariUI.LEGS[i][2];
        $gameVariables.setValue(V_KM, km);
        ShibariUI._overlay = new Sprite_ShRoute(leg);
    };

    //-------------------------------------------------------------------------
    // 旅の記録（エンディング）
    function Sprite_ShStats() { this.initialize.apply(this, arguments); }
    Sprite_ShStats.prototype = Object.create(Sprite.prototype);
    Sprite_ShStats.prototype.constructor = Sprite_ShStats;
    Sprite_ShStats.prototype.initialize = function() {
        Sprite.prototype.initialize.call(this, new Bitmap(Graphics.boxWidth, Graphics.boxHeight));
        this._t = 0; this.done = false;
        var pachi = $gameVariables.value(V_PACHI);
        var cal = $gameParty.numItems($dataItems[1]);
        this._tiles = [
            ['日数', '7', '日'], ['走行距離', '約3,800', 'km'], ['縛りすき家', String($gameVariables.value(V_SHIBARI)), '回'],
            ['パチンコ収支', (pachi >= 0 ? '+' : '−') + Math.abs(pachi).toLocaleString(), '円'],
            ['なくした財布', '1', '個'], ['カロリーメイト', String(cal), '/ 20 箱'],
            ['実績', String(ShibariUI.achCount()), '/ ' + (ShibariUI.ACH.length - 1)], ['トカラ列島 上陸', '0', '回']
        ];
    };
    Sprite_ShStats.prototype.update = function() {
        Sprite.prototype.update.call(this);
        var t = ++this._t;
        var n = Math.min(this._tiles.length, Math.floor((t - 20) / 14) + 1);
        if (t >= 20 && n !== this._shown) { this._shown = n; this.redraw(n); if (n > 0) AudioManager.playSe({name: 'Cursor2', volume: 60, pitch: 100, pan: 0}); }
        if (t > 160 && (Input.isTriggered('ok') || TouchInput.isTriggered())) this._t = t = Math.max(t, 600);
        if (t > 600) this.opacity = Math.max(0, 255 - (t - 600) * 10);
        if (t > 630) this.done = true;
    };
    Sprite_ShStats.prototype.redraw = function(n) {
        var b = this.bitmap, ctx = b._context;
        b.clear();
        b.fontFace = FONT; b.outlineWidth = 0;
        b.fontSize = 18; b.fontBold = true; b.textColor = C.accent;
        b.drawText('RESULT', 72, 40, 400, 26, 'left');
        b.fontSize = 38; b.textColor = C.text;
        b.drawText('旅の記録', 72, 66, 600, 50, 'left');
        var cols = 4, tw = 228, th = 150, gx = 16, x0 = 72, y0 = 150;
        for (var i = 0; i < n; i++) {
            var x = x0 + (i % cols) * (tw + gx), y = y0 + Math.floor(i / cols) * (th + gx), T = this._tiles[i];
            ctx.save(); rr(ctx, x, y, tw, th, 18);
            ctx.fillStyle = i === 7 ? 'rgba(255,77,109,0.18)' : 'rgba(255,255,255,0.07)'; ctx.fill();
            ctx.strokeStyle = i === 7 ? 'rgba(255,77,109,0.6)' : 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
            ctx.restore();
            b.fontSize = 16; b.fontBold = true; b.textColor = C.sub;
            b.drawText(T[0], x + 20, y + 18, tw - 40, 24, 'left');
            b.fontSize = 46; b.textColor = i === 7 ? C.red : C.text;
            b.fontSize = 16; var uw = b.measureTextWidth(T[2]); b.fontSize = 46;
            while (b.fontSize > 24 && b.measureTextWidth(T[1]) > tw - 46 - uw) b.fontSize -= 2;
            b.drawText(T[1], x + 18, y + 54 + (46 - b.fontSize) / 2, tw - 36, 56, 'left');
            var vw = b.measureTextWidth(T[1]);
            b.fontSize = 16; b.textColor = C.sub;
            b.drawText(T[2], x + 24 + vw, y + 78, uw + 4, 30, 'left');
        }
        if (n >= this._tiles.length) {
            b.fontSize = 16; b.fontBold = false; b.textColor = C.sub;
            b.drawText('▶ タップで次へ', 0, 520, Graphics.boxWidth - 72, 24, 'right');
        }
    };
    ShibariUI.stats = function() { ShibariUI._overlay = new Sprite_ShStats(); };

    //-------------------------------------------------------------------------
    // マップ画面への組み込み
    var _smCreate = Scene_Map.prototype.createDisplayObjects;
    Scene_Map.prototype.createDisplayObjects = function() {
        _smCreate.call(this);
        this._shHud = new Sprite_ShHud(); this.addChild(this._shHud);
        this._shMenu = new Sprite_ShMenuButton(); this.addChild(this._shMenu);
        this._shOverlayLayer = new Sprite(); this.addChild(this._shOverlayLayer);
        this._shToast = ShibariUI._toastSprite || new Sprite_ShToast();
        ShibariUI._toastSprite = this._shToast;
        this.addChild(this._shToast);
    };
    var _smUpdate = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function() {
        var ov = ShibariUI._overlay;
        if (ov && ov.parent !== this._shOverlayLayer) {
            if (ov.parent) ov.parent.removeChild(ov);
            this._shOverlayLayer.addChild(ov);
        }
        if (ov && ov.done) { this._shOverlayLayer.removeChild(ov); ShibariUI._overlay = null; }
        if (this._shMenu) {
            var show = !$gameMap.isEventRunning() && !$gameMessage.isBusy() && $gameSystem.isMenuEnabled();
            this._shMenu.opacity += show ? 32 : -48;
        }
        _smUpdate.call(this);
    };
    var _isMenuCalled = Scene_Map.prototype.isMenuCalled;
    Scene_Map.prototype.isMenuCalled = function() {
        return _isMenuCalled.call(this) || (TouchInput.isTriggered() && this._shMenu && this._shMenu.isTouched());
    };
    var _pmt = Scene_Map.prototype.processMapTouch;
    Scene_Map.prototype.processMapTouch = function() {
        if ((TouchInput.isTriggered() || TouchInput.isPressed()) && this._shMenu && this._shMenu.isTouched()) return;
        _pmt.call(this);
    };
    // 戦闘画面にもトースト
    var _sbCreate = Scene_Battle.prototype.createDisplayObjects;
    Scene_Battle.prototype.createDisplayObjects = function() {
        _sbCreate.call(this);
        this._shToast = ShibariUI._toastSprite || new Sprite_ShToast();
        ShibariUI._toastSprite = this._shToast;
        this.addChild(this._shToast);
    };
    Scene_Map.prototype.createMapNameWindow = function() {
        this._mapNameWindow = new Window_MapName();
        this._mapNameWindow.visible = false;
        this.addChild(this._mapNameWindow);
    };

    // 車内マップ（メモ欄に <car>）は、ゆらゆら揺れる
    var _ssmUpdate = Spriteset_Map.prototype.update;
    Spriteset_Map.prototype.update = function() {
        _ssmUpdate.call(this);
        if ($dataMap && $dataMap.note && $dataMap.note.indexOf('<car>') >= 0) {
            var f = Graphics.frameCount;
            this._tilemap.y = Math.round(Math.sin(f / 5) * 1.2 + (f % 97 === 0 ? 2 : 0));
        }
    };

    //-------------------------------------------------------------------------
    // メニュー
    Window_MenuCommand.prototype.makeCommandList = function() {
        this.addCommand('持ち物', 'item', true);
        this.addCommand('旅のしおり', 'notebook', true);
        this.addCommand('実績', 'achieve', true);
        this.addCommand('セーブ', 'save', this.isSaveEnabled());
        this.addCommand('設定', 'options', true);
        this.addCommand('タイトルへ', 'gameEnd', true);
    };
    var _smCmd = Scene_Menu.prototype.createCommandWindow;
    Scene_Menu.prototype.createCommandWindow = function() {
        _smCmd.call(this);
        this._commandWindow.setHandler('notebook', function() {
            $gameTemp.reserveCommonEvent(1);
            SceneManager.goto(Scene_Map);
        });
        this._commandWindow.setHandler('achieve', function() { SceneManager.push(Scene_ShAchieve); });
    };
    Window_MenuStatus.prototype.numVisibleRows = function() { return 5; };
    Window_MenuStatus.prototype.isCurrentItemEnabled = function() { return false; };
    Window_MenuStatus.prototype.drawItemImage = function(index) {
        var actor = $gameParty.members()[index], rect = this.itemRect(index);
        var s = Math.min(rect.height - 8, 96);
        this.drawFace(actor.faceName(), actor.faceIndex(), rect.x + 6, rect.y + 4, s, s);
    };
    Window_MenuStatus.prototype.drawItemStatus = function(index) {
        var actor = $gameParty.members()[index], rect = this.itemRect(index);
        var x = rect.x + 120, y = rect.y + 6, w = rect.width - 130;
        this.contents.fontSize = 22; this.contents.fontBold = true;
        this.changeTextColor(this.normalColor());
        this.drawText(actor.name(), x, y, 200);
        this.resetFontSettings();
        var seat = {1: '後部座席', 2: '運転席', 3: '助手席', 4: '2列目・左', 5: '2列目・右'}[actor.actorId()] || '';
        this.drawPill(seat, x + 110, y + 6, 'rgba(255,255,255,0.10)', C.sub, 14);
        var p = $gameVariables.value(P_VAR);
        this.contents.fontSize = 17;
        this.changeTextColor(C.accent2);
        this.drawText('縛り ' + (p >= 85 ? ShibariUI.SHIBARI[actor.actorId()] : '（まだ自由）'), x, y + 32, w);
        this.changeTextColor(C.sub);
        this.drawText('状態 ' + ShibariUI.condition(actor.actorId()), x, y + 58, w);
        this.resetFontSettings();
    };
    Window_ItemCategory.prototype.maxCols = function() { return 2; };
    Window_ItemCategory.prototype.makeCommandList = function() {
        this.addCommand('持ち物', 'item');
        this.addCommand('大事なもの', 'keyItem');
    };

    // 実績の画面
    function Window_ShAchieve() { this.initialize.apply(this, arguments); }
    Window_ShAchieve.prototype = Object.create(Window_Selectable.prototype);
    Window_ShAchieve.prototype.constructor = Window_ShAchieve;
    Window_ShAchieve.prototype.initialize = function(x, y, w, h) {
        Window_Selectable.prototype.initialize.call(this, x, y, w, h);
        this.refresh(); this.select(0); this.activate();
    };
    Window_ShAchieve.prototype.maxCols = function() { return 2; };
    Window_ShAchieve.prototype.maxItems = function() { return ShibariUI.ACH.length - 1; };
    Window_ShAchieve.prototype.itemHeight = function() { return 72; };
    Window_ShAchieve.prototype.drawItem = function(index) {
        var id = index + 1, a = ShibariUI.ACH[id], r = this.itemRect(index);
        var got = $gameSwitches.value(ACH_SW + id), hidden = id >= 21;
        var ctx = this.contents._context;
        ctx.save(); ctx.beginPath(); ctx.arc(r.x + 32, r.y + 36, 20, 0, Math.PI * 2);
        ctx.fillStyle = got ? C.accent2 : 'rgba(255,255,255,0.10)'; ctx.fill(); ctx.restore();
        this.contents.fontSize = 16; this.contents.fontBold = true;
        this.changeTextColor(got ? '#3a2400' : C.sub);
        this.drawText(String(id), r.x + 12, r.y + 24, 40, 'center');
        this.contents.fontSize = 20; this.changeTextColor(got ? C.text : C.sub);
        this.drawText(got ? a[0] : (hidden ? '？？？（隠し）' : '？？？'), r.x + 64, r.y + 6, r.width - 70);
        this.resetFontSettings();
        this.contents.fontSize = 15; this.changeTextColor(C.sub);
        this.drawText(got ? a[1] : (hidden ? '寄り道すると見つかるかも。' : 'まだ。'), r.x + 64, r.y + 36, r.width - 70);
        this.resetFontSettings();
    };
    function Scene_ShAchieve() { this.initialize.apply(this, arguments); }
    Scene_ShAchieve.prototype = Object.create(Scene_MenuBase.prototype);
    Scene_ShAchieve.prototype.constructor = Scene_ShAchieve;
    Scene_ShAchieve.prototype.create = function() {
        Scene_MenuBase.prototype.create.call(this);
        this._head = new Window_Base(0, 0, Graphics.boxWidth, 84);
        var h = this._head;
        h.contents.fontSize = 28; h.contents.fontBold = true;
        h.drawText('実績', 12, 6, 200);
        h.resetFontSettings();
        h.changeTextColor(C.accent2);
        h.drawText(ShibariUI.achCount() + ' / ' + (ShibariUI.ACH.length - 1), Graphics.boxWidth - 260, 8, 220, 'right');
        this.addWindow(h);
        this._list = new Window_ShAchieve(0, 84, Graphics.boxWidth, Graphics.boxHeight - 84);
        this._list.setHandler('cancel', this.popScene.bind(this));
        this._list.setHandler('ok', function() { this._list.activate(); }.bind(this));
        this.addWindow(this._list);
    };
    window.Scene_ShAchieve = Scene_ShAchieve;

    //-------------------------------------------------------------------------
    // タイトル
    Window_TitleCommand.prototype.windowWidth = function() { return 300; };
    Window_TitleCommand.prototype.updatePlacement = function() {
        this.x = 64;
        this.y = Graphics.boxHeight - this.height - 48;
    };
    Window_TitleCommand.prototype.makeCommandList = function() {
        this.addCommand('旅に出る', 'newGame');
        this.addCommand('続きから', 'continue', this.isContinueEnabled());
        this.addCommand('設定', 'options');
    };
    var _stCreateFg = Scene_Title.prototype.createForeground;
    Scene_Title.prototype.createForeground = function() {
        _stCreateFg.call(this);
        var b = new Bitmap(Graphics.boxWidth, 40);
        b.fontFace = FONT; b.fontSize = 14; b.outlineWidth = 0; b.textColor = 'rgba(244,246,251,0.6)';
        b.drawText('for 高野・タケ・帆足・龍馬・歩　｜　タップ / クリックで操作', 0, 0, Graphics.boxWidth - 40, 40, 'right');
        var s = new Sprite(b); s.y = Graphics.boxHeight - 44;
        this.addChild(s);
    };

    //-------------------------------------------------------------------------
    // 戦闘：5人で戦う
    Game_Party.prototype.maxBattleMembers = function() { return 5; };
    Window_BattleStatus.prototype.numVisibleRows = function() { return 5; };
    Window_PartyCommand.prototype.numVisibleRows = function() { return 5; };
    Window_ActorCommand.prototype.numVisibleRows = function() { return 5; };
    Window_BattleStatus.prototype.gaugeAreaWidth = function() { return 360; };
    Window_BattleStatus.prototype.drawGaugeAreaWithoutTp = function(rect, actor) {
        this.drawActorHp(actor, rect.x + 0, rect.y, 210);
        this.drawActorMp(actor, rect.x + 226, rect.y, 134);
    };
    Window_BattleStatus.prototype.drawBasicArea = function(rect, actor) {
        this.contents.fontBold = true;
        this.drawActorName(actor, rect.x + 0, rect.y, 120);
        this.contents.fontBold = false;
        this.drawActorIcons(actor, rect.x + 126, rect.y, rect.width - 126);
    };
    // 戦闘中のメッセージに名前タグを使わない場面もあるので、ログの背景だけ少し濃く
    Window_BattleLog.prototype.backColor = function() { return 'rgba(10,12,22,0.85)'; };

    // 全滅してもゲームオーバーにしない戦闘のために、敗北のMEを短く

    //-------------------------------------------------------------------------
    // 旅のしおり（共通イベント1から呼ぶ）
    ShibariUI.GUIDE = [[0, "集合場所は、龍馬の家の前。\n準備ができたら、龍馬に話しかけよう。"], [10, "鹿児島へ向かう車の中。"], [20, "熊本の湯ラックス。台風で足止め。\nタケが、何か言いたそうにしている。"], [30, "パチンコ店。空いている台に座ろう。"], [40, "湯ラックスで、一夜。"], [45, "トカラ列島は、断念した。行き先は「北」。\n出口（左下）から車に乗ろう。"], [50, "北へ向かう車の中。"], [60, "山口のパーキングエリア。\nひと休みしたら、車に戻ろう。"], [70, "広島へ向かう車の中。"], [80, "広島のすき家。"], [90, "うさぎの島・大久野島。うさぎに話しかけよう。\n島の上のほうの資料館にも寄ろう。"], [95, "大久野島毒ガス資料館。\n静かに、見ていこう。出口は下。"], [100, "次の行き先を決める。"], [110, "青森へ向かう車の中。到着まで、17時間。"], [120, "兵庫のパーキングエリア。\n……何をしたかは、覚えていない。車に戻ろう。"], [130, "夜通し、北へ。"], [140, "山形の海。"], [141, "山形の海。\n高野が、ボートを膨らませたがっている。"], [142, "ボートが、海に浮かんでいる。\n波打ち際から乗ってみよう。"], [145, "車に戻って、青森へ。"], [150, "青森へ向かう車の中。"], [160, "青森県最北端のすき家。"], [170, "青森の土産屋。"], [171, "店の奥で、高野と帆足が何かを見つけたらしい。\n奥の棚を見てみよう。"], [175, "車に戻って、仙台へ。出口は下。"], [180, "仙台へ向かう車の中。"], [190, "仙台。"], [191, "仙台。まずは牛タン屋へ（左の店）。"], [200, "仙台。次は、となりの居酒屋へ。"], [205, "車で、カプセルホテルへ向かおう。\n龍馬の車は、通りの右。"], [210, "仙台の夜の車内。"], [220, "カプセルホテル。"], [221, "カプセルホテル。\n自分のカプセル（まんなか）で寝よう。"], [230, "西へ向かう車の中。"], [240, "伊勢神宮。"], [241, "伊勢神宮。\n奥の正宮まで歩いていこう。"], [245, "三重の、パチンコの聖地へ。\n参道を戻って、出口から向かおう。"], [250, "オールナイトのパチンコ店。"], [251, "並び打ちしよう。\nみんなの右の台が空いている。"], [255, "財布がない。店の中を探して、\n景品カウンター（右下）にも聞いてみよう。"], [257, "財布は、見つからなかった。\n出口から車に戻ろう。"], [260, "京都へ向かう車の中。"], [270, "京都のAirbnb。"], [276, "昼は、ラーメン屋へ。\n出口（下）から外に出よう。"], [280, "ラーメン屋の行列。"], [281, "財布がない。親に電話しよう。\n行列を抜けた、右のほうの静かな場所で。"], [283, "コンビニのATMで、お金を下ろそう。"], [285, "ラーメン屋の順番が来た。"], [290, "歴史を刻め。"], [300, "大阪へ向かう車の中。"], [310, "大阪。"], [315, "旅も、終わりが近い。\n通りの右の端から、車に戻ろう。"], [320, "大分へ帰る車の中。"], [330, "最後の縛り。"], [340, "おつかれさまでした。"]];
    ShibariUI.guide = function() {
        var p = $gameVariables.value(P_VAR), t = '';
        for (var i = 0; i < ShibariUI.GUIDE.length; i++) if (p >= ShibariUI.GUIDE[i][0]) t = ShibariUI.GUIDE[i][1];
        $gameMessage.setFaceImage('', 0);
        $gameMessage.setBackground(0);
        $gameMessage.setPositionType(1);
        $gameMessage.add('@旅のしおり');
        t.split('\n').forEach(function(l) { $gameMessage.add(l); });
        $gameMessage.add('\\C[8]実績 ' + ShibariUI.achCount() + ' / ' + (ShibariUI.ACH.length - 1) + '\\C[0]');
    };

    //-------------------------------------------------------------------------
    // 次に話しかける相手の目印（ページ先頭の注釈 <mark>）
    Game_Event.prototype.shMark = function() {
        if (this._pageIndex < 0 || this._erased) return false;
        if (this._shMarkPage !== this._pageIndex) {
            this._shMarkPage = this._pageIndex;
            var l = this.list();
            this._shMark = !!(l && l.some(function(c) { return c.code === 108 && String(c.parameters[0]).indexOf('<mark>') >= 0; }));
        }
        return this._shMark;
    };
    var _spcUpdate = Sprite_Character.prototype.update;
    Sprite_Character.prototype.update = function() {
        _spcUpdate.call(this);
        this.updateShMark();
    };
    Sprite_Character.prototype.updateShMark = function() {
        var ch = this._character;
        var on = (ch instanceof Game_Event) && ch.shMark() && !$gameMap.isEventRunning() && !$gameMessage.isBusy();
        if (on && !this._shMarkSprite) {
            var b = new Bitmap(30, 26), ctx = b._context;
            ctx.beginPath(); ctx.moveTo(3, 4); ctx.lineTo(27, 4); ctx.lineTo(15, 22); ctx.closePath();
            ctx.fillStyle = C.accent2; ctx.fill();
            ctx.lineWidth = 2.5; ctx.strokeStyle = '#1a1206'; ctx.stroke();
            b._setDirty();
            this._shMarkSprite = new Sprite(b);
            this._shMarkSprite.anchor.x = 0.5; this._shMarkSprite.anchor.y = 1;
            this.addChild(this._shMarkSprite);
        }
        if (this._shMarkSprite) {
            this._shMarkSprite.visible = on;
            if (on) {
                var h = (this._characterName && this.bitmap && this.bitmap.isReady()) ? Math.min(this.patternHeight(), 120) : 48;
                this._shMarkSprite.y = -h - 2 + Math.round(Math.sin(Graphics.frameCount / 8) * 3);
            }
        }
    };

    //-------------------------------------------------------------------------
    // エンディングのスクロール文章は中央ぞろえ
    Window_ScrollText.prototype.refresh = function() {
        var lines = this._text.split('\n');
        this.resetFontSettings();
        this._allTextHeight = lines.length * this.lineHeight();
        this.createContents();
        this.origin.y = -this.height;
        for (var i = 0; i < lines.length; i++) {
            var plainText = this.convertEscapeCharacters(lines[i]).replace(/\x1b[A-Z]+\[\d+\]/gi, '');
            var w = this.textWidth(plainText);
            this.drawTextEx(lines[i], Math.max(0, Math.floor((this.contentsWidth() - w) / 2)), i * this.lineHeight());
        }
    };

    //-------------------------------------------------------------------------
    // はじめから「常時ダッシュ」
    var _cmApply = ConfigManager.applyData;
    ConfigManager.applyData = function(config) {
        _cmApply.call(this, config);
        if (config.alwaysDash === undefined) this.alwaysDash = true;
    };
})();
