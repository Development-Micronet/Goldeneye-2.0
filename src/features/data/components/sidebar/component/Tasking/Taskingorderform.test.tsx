import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentProps } from "react";
import { beforeEach, expect, it, vi } from "vitest";

import { apiClient } from "../../../../../../api/apiClient";
import { useAuthStore } from "../../../../../../store/useAuthStore";
import type { User } from "../../../../../../store/useAuthStore";
import { PHR_MONO } from "../../../../../../test/orderOptions";
import { TaskingOrderForm } from "./Taskingorderform";

vi.mock("../../../../../../api/apiClient", () => ({ apiClient: { post: vi.fn() } }));
vi.mock("react-toastify", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const post = vi.mocked(apiClient.post);
const rings = [
  [
    [79.05, 21.1],
    [79.1, 21.1],
    [79.1, 21.15],
    [79.05, 21.1],
  ],
];
const aoi = { type: "Polygon", coordinates: rings };

type Props = Partial<ComponentProps<typeof TaskingOrderForm>>;

const openForm = async (roleName: string, props: Props = {}) => {
  useAuthStore.setState({
    accessToken: "token",
    user: { roleName, email: "user@example.com" } as User,
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TaskingOrderForm
        aoiLabel="Nagpur"
        rings={rings}
        mission="PLEIADES"
        progType="ONEDAY"
        acquisitionMode="MONO"
        startDate="2099-01-01"
        endDate="2099-01-05"
        cloudCover={10}
        maxIncidence={30}
        onCancel={vi.fn()}
        onSubmitted={vi.fn()}
        {...props}
      />
    </QueryClientProvider>,
  );
  await screen.findByLabelText(/Geometric Processing/);
};

const choose = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

const send = async (button: string) => {
  click("Proceed");
  click("Proceed");
  screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));
  click(button);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  return post.mock.calls[1];
};

beforeEach(() => {
  post.mockReset();
  post.mockResolvedValue({ data: { success: true, data: { fields: PHR_MONO } } });
});

it.each([
  ["PLEIADESNEO", "STEREO", "PNEO", "stereo"],
  ["PLEIADES", "TRI", "PHR", "tristereo"],
  ["SPOT", "MONO", "SPOT", "mono"],
] as const)("asks the API for %s %s", async (mission, acquisitionMode, satellite, mode) => {
  await openForm("superadmin", { mission, acquisitionMode });
  expect(post).toHaveBeenCalledExactlyOnceWith("/products/order-options/", {
    satellite,
    mode,
    aoi,
  });
});

it("an order has the names of the order API and only the shown inputs", async () => {
  await openForm("superadmin");
  choose(/Geometric Processing/, "projected");
  const [url, payload] = await send("Place order");
  expect(url).toBe("/tasking/pleiades-one-day/order/");
  expect(payload).toMatchObject({
    aoi,
    processing_level: "projected",
    projection_1: "32644",
    spectral_processing: "pansharpened",
    pixel_coding: "12bits",
    radiometric_processing: "reflectance",
    licence: "standard",
    priority: "standard",
  });
  expect(payload).not.toHaveProperty("dem");
  expect(payload).not.toHaveProperty("geometric_processing");
});

it.each(["ONEDAY", "ONEPLAN"] as const)(
  "a request has the names of the options (%s)",
  async (progType) => {
    await openForm("admin", { progType });
    const [url, payload] = await send("Raise request");
    expect(url).toBe("/indent/");
    expect(payload).toMatchObject({
      indentType: "Tasking",
      missions: "PLEIADES",
      geometric_processing: "ortho",
      projection_code: "32644",
      orthorectification_dem_reference: "best_available",
      spectral_bands_combination: "pansharpened",
      licence: "standard",
    });
  },
);

it("starts with the values of the request, and with the default for one that is not allowed", async () => {
  await openForm("superadmin", {
    requested: { geometric_processing: "projected", projection_code: "4326", licence: "null" },
  });
  expect(screen.getByLabelText(/Geometric Processing/)).toHaveValue("projected");
  expect(screen.getByLabelText(/Projection Code/)).toHaveValue("4326");
  expect(screen.getByLabelText(/Licence/)).toHaveValue("standard");
  choose(/Projection Code/, "32644");
  expect(screen.getByLabelText(/Projection Code/)).toHaveValue("32644");
});

it("shows only the chosen production values in the confirmation", async () => {
  await openForm("superadmin");
  choose(/Geometric Processing/, "primary");
  click(/Confirmation/);
  expect(
    screen.getByText("Bundle: Panchromatic 50cm + Multispectral 2m 4-band"),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Projection Code/)).toBeNull();
  expect(screen.queryByText(/Geometric quality can suffer/)).toBeNull();
});

it("cannot be ordered while the order details are wrong", async () => {
  await openForm("superadmin", { cloudCover: 500 });
  click(/Confirmation/);
  screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));
  expect(screen.getByRole("button", { name: "Place order" })).toBeDisabled();
  expect(screen.getByText("Please complete the Order details step first.")).toBeInTheDocument();
});
