import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import AnalogClock from "@/components/ui/analog-clock";

describe("AnalogClock", () => {
  it("rounds numeral coordinates for stable server-rendered SVG markup", () => {
    const html = renderToStaticMarkup(React.createElement(AnalogClock));

    expect(html).toContain('x="50.64" y="128.50"');
  });
});
