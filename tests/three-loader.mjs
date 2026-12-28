const THREE_URL = new URL('../lib/three.js', import.meta.url).href;
export function resolve(specifier, context, next) {
  return specifier === 'three' ? {url: THREE_URL, shortCircuit: true} : next(specifier, context);
}
