import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";

import { apiClient } from "../../../../../api/apiClient";
import { useAuthStore } from "../../../../../store/useAuthStore";
import type { User } from "../../../../../store/useAuthStore";
import { PNEO_MONO } from "../../../../../test/orderOptions";
import type { SelectedArchiveProduct } from "../store/useArchiveProductStore";
import { ArchiveOrderForm } from "./Archiveorderform";

vi.mock("../../../../../api/apiClient", () => ({ apiClient: { post: vi.fn() } }));
vi.mock("sweetalert2", () => ({ default: { fire: vi.fn() } }));

const post = vi.mocked(apiClient.post);
const OPTIONS_URL = "/products/order-options/";
const optionsAnswer = { data: { success: true, data: { fields: PNEO_MONO } } };

const aoi = {
  type: "Polygon" as const,
  coordinates: [
    [
      [79.05, 21.1],
      [79.1, 21.1],
      [79.1, 21.15],
      [79.05, 21.1],
    ],
  ],
};

const openForm = (raw: object = { constellation: "PNEO", productType: "mono" }) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ArchiveOrderForm
        product={
          {
            id: "img-1",
            name: "Pléiades Neo",
            sensor: "PNEO",
            date: "2026-01-02",
            raw,
          } as unknown as SelectedArchiveProduct
        }
        aoi={aoi}
        aoiLabel="Nagpur"
        onClose={vi.fn()}
      />
    </QueryClientProvider>,
  );

const choose = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

const fillDelivery = () => {
  choose(/^Application/, "mapping");
  choose(/^Delivery Type/, "Network");
};

beforeEach(() => {
  post.mockReset();
  post.mockResolvedValue(optionsAnswer);
  useAuthStore.setState({
    accessToken: "token",
    user: { roleName: "user", email: "user@example.com" } as User,
  });
});

it("asks the API for this satellite, mode and area", async () => {
  openForm({ constellation: "PHR", productType: "stereo" });
  expect(screen.getByRole("status")).toHaveTextContent("Loading options");
  expect(screen.getByRole("button", { name: "Proceed" })).toBeDisabled();
  await screen.findByLabelText(/Geometric Processing/);
  expect(post).toHaveBeenCalledExactlyOnceWith(OPTIONS_URL, {
    satellite: "PHR",
    mode: "stereo",
    aoi,
  });
});

it("shows Projection and DEM for Ortho, only Projection for Projected, nothing for Primary", async () => {
  openForm();
  await screen.findByLabelText(/Geometric Processing/);

  choose(/Geometric Processing/, "ortho");
  expect(screen.getByLabelText(/Projection Code/)).toBeInTheDocument();
  expect(screen.getByLabelText(/DEM Reference/)).toBeInTheDocument();

  choose(/Geometric Processing/, "projected");
  expect(screen.getByLabelText(/Projection Code/)).toBeInTheDocument();
  expect(screen.queryByLabelText(/DEM Reference/)).toBeNull();

  choose(/Geometric Processing/, "primary");
  expect(screen.queryByLabelText(/Projection Code/)).toBeNull();
  expect(screen.queryByLabelText(/DEM Reference/)).toBeNull();
});

it.each([
  ["user", "Raise Request"],
  ["superadmin", "Order place"],
])("sends the codes of the shown inputs (%s)", async (roleName, button) => {
  useAuthStore.setState({ user: { roleName, email: "user@example.com" } as User });
  openForm();
  await screen.findByLabelText(/Geometric Processing/);
  fireEvent.click(screen.getByLabelText("Full strip"));
  choose(/Geometric Processing/, "projected");
  choose(/Radiometric Processing/, "display");
  click("Proceed");
  fillDelivery();
  click("Proceed");
  screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));
  expect(screen.getByText("32644 WGS84/UTM 44N (N. hemisphere - 78E to 84E)")).toBeInTheDocument();
  expect(screen.queryByText(/DEM Reference/)).toBeNull();

  post.mockResolvedValue({ data: { success: true } });
  click(button);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(post.mock.calls[1]).toEqual([
    "/indent/",
    {
      indentType: "Archival",
      aoi,
      properties: { archive_image_id: "img-1", sensor: "PNEO", acquisitionDate: "2026-01-02" },
      full_strip: true,
      geometric_processing: "projected",
      projection_code: "32644",
      spectral_bands_combination: "full_bundle",
      product_format: "dimap_jpeg2000_optimized",
      pixel_coding: "8bits",
      radiometric_processing: "display",
      licence: "standard",
      priority: "standard",
      deliveryType: "Network",
      emailId: "user@example.com",
      comments: "Archive search imagery order",
      customerReference: "Nagpur",
      application: "mapping",
    },
  ]);
});

it("cannot be sent while the Delivery step is empty", async () => {
  openForm();
  await screen.findByLabelText(/Geometric Processing/);
  click(/Confirmation/);
  screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));
  expect(screen.getByRole("button", { name: "Raise Request" })).toBeDisabled();
  expect(screen.getByText("Please complete the Delivery step first.")).toBeInTheDocument();
});

it("shows the reason of the API, and Retry asks again", async () => {
  post.mockRejectedValueOnce({
    response: { status: 400, data: { success: false, message: "aoi must be a GeoJSON Polygon." } },
  });
  openForm();
  expect(await screen.findByRole("alert")).toHaveTextContent("aoi must be a GeoJSON Polygon.");
  expect(screen.getByRole("button", { name: "Proceed" })).toBeDisabled();
  click("Retry");
  expect(await screen.findByLabelText(/Geometric Processing/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Proceed" })).toBeEnabled();
});

it("a satellite without options can still be requested", async () => {
  openForm({ constellation: "DMC", productType: "32m" });
  expect(screen.getByText("This satellite has no production options.")).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
  click("Proceed");
  fillDelivery();
  click("Proceed");
  screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));
  click("Raise Request");
  await waitFor(() => expect(post).toHaveBeenCalledOnce());
  expect(post.mock.calls[0][1]).toMatchObject({ indentType: "Archival", full_strip: false });
  expect(post.mock.calls[0][1]).not.toHaveProperty("licence");
});
