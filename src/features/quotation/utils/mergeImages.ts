const isUploaded = (img: any) => img?.file instanceof File;

/**
 * Puts the pictures taken on the Data page into the images of the quotation.
 * - Product pictures (archiveKey): new ones are added, the ones already there keep their caption
 *   and attachments, and the ones of removed products go away.
 * - A map screenshot without a product replaces the old one, with its caption and attachments.
 * - Images uploaded by the user always stay.
 */
export function mergeImages(current: any[], taken: any[]): any[] {
  const pictures = taken.filter((img) => !isUploaded(img));
  const oldMap = current.find((img) => !img.archiveKey && !isUploaded(img));
  const newMap = pictures.find((img) => !img.archiveKey);

  return [
    ...(newMap
      ? [
          {
            ...newMap,
            caption: oldMap?.caption || newMap.caption,
            supportingfiles: oldMap?.supportingfiles?.length
              ? oldMap.supportingfiles
              : newMap.supportingfiles,
          },
        ]
      : oldMap
        ? [oldMap]
        : []),
    ...pictures
      .filter((img) => img.archiveKey)
      .map((img) => current.find((old) => old.archiveKey === img.archiveKey) ?? img),
    ...current.filter(isUploaded),
  ];
}
