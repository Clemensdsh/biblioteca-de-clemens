// 只供 tsconfig.typecheck.json 使用的类型声明（项目自己的 tsconfig.json 靠 vite/client 提供，那个类型包现在装不上）。
declare module '*?raw' {
  const content: string
  export default content
}
