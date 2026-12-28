import { buildPreviewHTML } from "../assets/preview/Preview";
import { toast } from "react-toastify";
import { downloadAsPDF } from "../hooks/Usepdfdownload";
import { fetchTechspecImages } from "./techspecImages";

interface FileResource {
  url: string;
}

interface QuotationImage {
  id: number | string;
  image?: FileResource | null;
  kml_file?: FileResource | null;
  html_file?: FileResource | null;
  caption?: string;
  attachment_type?: string;
  order?: number;
}

export interface QuotationData {
  quote_no?: string;
  reference_no?: string;
  reference_date?: string;
  date?: string;
  to_company?: string;
  authorized_name?: string;
  from_company?: string;
  delivery?: string;
  incoterms?: string;
  payment?: string;
  purchase_order?: string;
  validity?: string;
  description?: any[];
  cgst?: number;
  sgst?: number;
  igst?: number;
  discount?: number | string;
  products?: unknown[];
  terms_and_specifications?: unknown[];
  metadata?: Record<string, unknown>;
  images?: QuotationImage[];
  state?: string;
  city?: string;
  country?: string;
  street?: string;
  address_line_1?: string;
  address_line_2?: string;
  from_company_email?: string;
  from_company_address?: string;
  receiver_company_authorized_person?: string;
  receiver_company_email?: string;
  postal_code?: string;
  verified?: boolean;
}

interface PreviewImage {
  id: number | string;
  dataUrl: string | ArrayBuffer | null;
  caption: string;
  kml_url: string | null;
  html_file: FileResource | null;
  kml_download_url: string | null;
  attachment_type: string;
  supportingfile: boolean;
  order: number;
}

async function kmlToDataURI(url?: string | null): Promise<string | ArrayBuffer | null> {
  if (!url) return null;

  try {
    const res = await fetch(url, { mode: "cors" });
    const blob = await res.blob();

    return await new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);

      reader.readAsDataURL(blob);
    });
  } catch {
    return url;
  }
}

async function toBase64(url?: string | null): Promise<string | ArrayBuffer | null> {
  if (!url) return null;

  try {
    const res = await fetch(url, { mode: "cors" });
    const blob = await res.blob();

    return await new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);

      reader.readAsDataURL(blob);
    });
  } catch {
    return url;
  }
}

export async function exportQuotationToPDF(quotationData: QuotationData): Promise<void> {
  try {
    const q = quotationData;

    const fileName = `micronet_${q.quote_no || "quotation"}.pdf`;

    const extraImages: any[] = await Promise.all(
      (q.images ?? []).map(async (img: any, idx: number) => {
        const imgSrc = img.image?.url ?? img.image ?? img.url;
        return {
          id: img.id,
          dataUrl: await toBase64(imgSrc),
          caption: img.caption ?? img.captions ?? `Image ${idx + 1}`,
          kml_file: img.kml_file ?? img.kml ?? img.kml_url ?? null,
          html_file: img.html_file ?? img.html ?? img.html_url ?? null,
          jpg_file: img.jpg_file ?? img.jpg ?? img.jpg_url ?? null,
          supportingfiles: Array.isArray(img.supportingfiles) ? img.supportingfiles : [],
          order: img.order ?? idx,
        };
      }),
    );

    extraImages.sort((a, b) => a.order - b.order);

    // The same data as the preview in the list, so both show the same quotation
    const items = Array.isArray(q.description) ? q.description : [];
    const techspecimage: any = await fetchTechspecImages(items.map((item) => item.item));

    const html = buildPreviewHTML({
      quote_no: q.quote_no,
      reference_no: q.reference_no ?? "",
      reference_date: q.reference_date ?? q.date ?? "",
      date: q.date ?? "",
      to_company: q.to_company,
      authorized_name: q.authorized_name,
      receiver_company_authorized_person: q.receiver_company_authorized_person ?? "",
      receiver_company_email: q.receiver_company_email ?? "",
      from_company: q.from_company,
      from_company_email: q.from_company_email ?? "",
      from_company_address: q.from_company_address ?? "",
      delivery: q.delivery,
      incoterms: q.incoterms,
      payment: q.payment,
      purchase_order: q.purchase_order,
      validity: q.validity,
      items,
      techspecimage,
      cgst_pct: q.cgst ?? 0,
      sgst_pct: q.sgst ?? 0,
      igst_pct: q.igst ?? 0,
      discountPct: Number(q.discount) || 0,
      discountEnabled: Number(q.discount) > 0,
      products: q.products ?? [],
      terms_and_specifications: q.terms_and_specifications ?? [],
      metadata: q.metadata ?? {},
      extraImages,
      state: q.state,
      city: q.city,
      country: q.country,
      address_line_1: q.address_line_1 ?? q.street ?? "",
      address_line_2: q.address_line_2 ?? "",
      postal_code: q.postal_code,
      verified: q.verified,
    });

    const opened = await downloadAsPDF(html, fileName);
    if (!opened) throw new Error("The print window could not be opened");
  } catch (err) {
    console.error("PDF export failed:", err);

    toast.error(`PDF generation failed: ${err instanceof Error ? err.message : "Unknown error"}`, {
      id: "pdf-gen",
    });
  }
}
