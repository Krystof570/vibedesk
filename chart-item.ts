import { create, type Item } from "./core";

export function createChartItem(
  a: Item,
  sheet = Object.keys(a.data.sheets)[0],
  range = "A1:B5",
) {
  const g = create("Grafy", "Nový graf");
  g.data.graph = {
    source: a.id,
    sheet,
    range,
    type: "bar",
    color: "#5564ef",
    legend: true,
    x: "",
    y: "",
  };
  return g;
}
