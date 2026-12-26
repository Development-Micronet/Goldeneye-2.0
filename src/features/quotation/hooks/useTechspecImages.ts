import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { fetchTechspecImages } from "../utils/techspecImages";

/** Keeps the technical specification images in step with the quotation's item names. */
export const useTechspecImages = (items?: { item?: string }[] | null) => {
  const namesKey = JSON.stringify(
    [...new Set((items ?? []).map((i) => i?.item?.trim()).filter(Boolean))].sort(),
  );

  // Item names are editable, so wait for typing to pause before searching.
  const [debouncedKey, setDebouncedKey] = useState(namesKey);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedKey(namesKey), 500);
    return () => clearTimeout(timer);
  }, [namesKey]);

  const names: string[] = JSON.parse(debouncedKey);
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["quotationTechspecImages", debouncedKey],
    queryFn: () => fetchTechspecImages(names),
    enabled: names.length > 0,
    placeholderData: keepPreviousData,
  });

  const fetchSpecification = async () => {
    if (!names.length) {
      toast.info("No items to fetch specs for");
      return;
    }
    const { data: images } = await refetch();
    if (images?.length) toast.success("Technical specification images updated");
    else toast.info("No technical specification image found for these items");
  };

  return { techspecimage: names.length ? (data ?? []) : [], isFetching, fetchSpecification };
};
