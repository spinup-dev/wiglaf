// harness.tsx imports the door under this name, and page.ts says where it lies. So the types hold before anything is built.
declare module 'virtual:sign-in' {
  export const screens: import('./built.ts').SignInScreens;
}
