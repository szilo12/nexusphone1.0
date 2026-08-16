/// <reference types="vite/client" />

declare module "*.jpg" {
  const value: string;
  export default value;
}
declare module "*.png" {
  const value: string;
  export default value;
}
declare module "*.css?url" {
  const value: string;
  export default value;
}
