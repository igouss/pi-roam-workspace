import { Dialog } from "@earendil-works/elanor-react";

type Menu = { readonly id: string };
type MenuList = ReadonlyArray<Menu>;

export function Panel(_props: { readonly items?: MenuList }) {
  return <Dialog.Root />;
}
