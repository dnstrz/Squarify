(() => {
    const { before } = vendetta.patcher;
    const { React, ReactNative: RN } = vendetta.metro.common;
    const { storage } = vendetta.plugin;
    const useProxy = vendetta.storage && vendetta.storage.useProxy;
    const Forms =
        (vendetta.ui && vendetta.ui.components && vendetta.ui.components.Forms) || {};

    const RADIUS_KEYS = [
        "borderRadius",
        "borderTopLeftRadius",
        "borderTopRightRadius",
        "borderBottomLeftRadius",
        "borderBottomRightRadius",
        "borderTopStartRadius",
        "borderTopEndRadius",
        "borderBottomStartRadius",
        "borderBottomEndRadius",
    ];

    const unpatches = [];

    const isCircle = (s) =>
        typeof s.width === "number" &&
        s.width === s.height &&
        typeof s.borderRadius === "number" &&
        s.borderRadius >= s.width / 2;

    const squarify = (style) => {
        if (!style) return style;
        const flat = RN.StyleSheet.flatten(style);
        if (!flat) return style;

        let hasRadius = false;
        for (const k of RADIUS_KEYS) {
            if (flat[k]) { hasRadius = true; break; }
        }
        if (!hasRadius) return style;
        if (storage.keepCircles && isCircle(flat)) return style;

        const out = Object.assign({}, flat);
        for (const k of RADIUS_KEYS) if (out[k]) out[k] = 0;
        return out;
    };

    const patchComponent = (Comp) => {
        try {
            if (!Comp || typeof Comp.render !== "function") return;
            unpatches.push(
                before("render", Comp, (args) => {
                    const props = args[0];
                    if (props && props.style) {
                        return [
                            Object.assign({}, props, { style: squarify(props.style) }),
                            ...args.slice(1),
                        ];
                    }
                })
            );
        } catch (err) {
            console.log("[Squarify] patch failed", err);
        }
    };

    const Settings = () => {
        if (useProxy) useProxy(storage);
        const e = React.createElement;
        const set = (v) => { storage.keepCircles = v; };

        const row = Forms.FormSwitchRow
            ? e(Forms.FormSwitchRow, {
                  label: "Keep circles round (avatars, dots)",
                  value: !!storage.keepCircles,
                  onValueChange: set,
              })
            : e(
                  RN.View,
                  { style: { flexDirection: "row", justifyContent: "space-between", padding: 16 } },
                  e(RN.Text, { style: { color: "#fff" } }, "Keep circles round (avatars, dots)"),
                  e(RN.Switch, { value: !!storage.keepCircles, onValueChange: set })
              );

        return e(RN.ScrollView, null, row);
    };

    const plugin = {
        onLoad() {
            if (storage.keepCircles === undefined) storage.keepCircles = false;
            patchComponent(RN.View);
            patchComponent(RN.Image);
            patchComponent(RN.TextInput);
        },
        onUnload() {
            unpatches.forEach((u) => u());
            unpatches.length = 0;
        },
        settings: Settings,
    };
    plugin.default = plugin;
    return plugin;
})()
