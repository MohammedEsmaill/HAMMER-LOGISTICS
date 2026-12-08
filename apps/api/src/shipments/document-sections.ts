import {
  Direction,
  DocumentSection,
  Prisma,
  ShipmentMode,
} from '@prisma/client';

/** The four parts of a shipment's papers, in their order on the screen. */
export const DOCUMENT_SECTIONS: DocumentSection[] = [
  'SHIPPING_AGENCY',
  'CUSTOMS',
  'TRANSPORT',
  'SCANS',
];

export const SECTION_LABELS: Record<DocumentSection, string> = {
  SHIPPING_AGENCY: 'التوكيلات الملاحية',
  CUSTOMS: 'الجمارك',
  TRANSPORT: 'النقل',
  SCANS: 'الصور الضوئية',
};

/** The parts a shipment's papers must have: transport only where the office trucks (sea import). */
export const sectionsOf = (
  direction: Direction,
  mode: ShipmentMode,
): DocumentSection[] =>
  DOCUMENT_SECTIONS.filter(
    (s) => s !== 'TRANSPORT' || (direction === 'IMPORT' && mode === 'SEA'),
  );

const lacks = (section: DocumentSection): Prisma.ShipmentWhereInput => ({
  documents: { none: { section, deletedAt: null } },
});

/**
 * The shipments whose papers are not complete: a part of theirs with no file at all
 * (one file a part is enough: a combined one). With a section, that part only.
 */
export function missingDocumentsWhere(
  section?: DocumentSection,
): Prisma.ShipmentWhereInput {
  const transport: Prisma.ShipmentWhereInput = {
    AND: [{ direction: 'IMPORT' }, { mode: 'SEA' }, lacks('TRANSPORT')],
  };
  if (section === 'TRANSPORT') return transport;
  if (section) return lacks(section);
  return {
    OR: [lacks('SHIPPING_AGENCY'), lacks('CUSTOMS'), lacks('SCANS'), transport],
  };
}

/** A shipment's parts with no file yet, from the sections of its files. */
export const missingSections = (
  shipment: { direction: Direction; mode: ShipmentMode },
  present: DocumentSection[],
) =>
  sectionsOf(shipment.direction, shipment.mode).filter(
    (s) => !present.includes(s),
  );
