// Next.js declares *.module.css, but TypeScript's noUncheckedSideEffectImports
// also needs a declaration for plain CSS side-effect imports (e.g. globals.css).
declare module "*.css";
