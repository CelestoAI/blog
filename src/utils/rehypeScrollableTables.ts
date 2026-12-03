import type { RehypePlugin } from "@astrojs/markdown-remark";
import type { Element, Root } from "hast";

function wrapTables(parent: Root | Element) {
  parent.children = parent.children.map(node => {
    if (node.type !== "element") return node;

    wrapTables(node);
    if (node.tagName !== "table") return node;

    return {
      type: "element",
      tagName: "div",
      properties: {
        className: ["table-scroll"],
        role: "region",
        ariaLabel: "Scrollable table",
        tabIndex: 0,
      },
      children: [node],
    };
  });
}

const rehypeScrollableTables: RehypePlugin<[]> = () => wrapTables;

export default rehypeScrollableTables;
