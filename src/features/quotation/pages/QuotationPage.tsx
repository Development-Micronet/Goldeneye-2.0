import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import Quotationlayout from "../components/Quotationlayout";
import CreateQuotation from "../components/CreateQuotation";
import UpdateQuotation from "../components/UpdateQuotation";

export const QuotationPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const view = searchParams.get("view");
  // A new key starts the form again with empty (or saved) values
  const [formKey, setFormKey] = useState(0);
  const restart = () => setFormKey((key) => key + 1);

  if (view === "create") {
    return <CreateQuotation key={formKey} onClear={restart} />;
  }

  if (view === "update") {
    return <UpdateQuotation key={`${searchParams.get("id")}-${formKey}`} onClear={restart} />;
  }

  return <Quotationlayout />;
};
