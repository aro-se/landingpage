// Runs before the first paint: with WebGL the page leaves room for the dot cloud,
// without it, or without JavaScript, it is laid out as a still version of itself.
if (window.WebGLRenderingContext) document.documentElement.classList.add('cloud');
