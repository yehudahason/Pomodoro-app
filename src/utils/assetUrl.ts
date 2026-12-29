// Public files are copied as-is by Vite. Include the deployment base path so
// they also work on GitHub Pages and when restoring a nested route.
export function assetUrl(filename: string): string {
  return `${import.meta.env.BASE_URL}assets/${filename}`;
}
