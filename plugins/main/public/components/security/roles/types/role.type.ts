export interface Role {
  id: number;
  name: string;
  policies: number[];
  users: number[];
  rules: number[];
}
