// VR on a Windows PC (seen with a Rift CV1 in Edge): drawn through WebXR "layers", which Three.js picks
// whenever the browser offers it, the headset shows nothing but "The page isn't responding". Hiding the
// offer makes Three.js use the older, universal XRWebGLLayer. Stand-alone headsets (Quest) are left alone.
(() => {
    const state = window.XRRenderState?.prototype;
    if (/Windows/.test(navigator.userAgent) && state && 'layers' in state) delete state.layers;
})();
