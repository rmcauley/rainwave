import type { detailTableRowContext } from './detailTableRow.context';
import { detailTableRowTemplate } from './detailTableRow.template';

const DETAIL_TABLE_ROW_COOL_CLASS = 'detail-table-row--cool';
const DETAIL_LINK_CLASS = 'detail-table-row-detail-link';
const DETAIL_LINK_ICON_LOADING_CLASS = `${DETAIL_LINK_CLASS}-icon--loading`;

function detailTableRow(context: detailTableRowContext): ReturnType<typeof detailTableRowTemplate> {
  const template = detailTableRowTemplate(context);

  if (context.cool) {
    template.$root.classList.add(DETAIL_TABLE_ROW_COOL_CLASS);
  }

  return template;
}

export {
  detailTableRow,
  DETAIL_TABLE_ROW_COOL_CLASS,
  DETAIL_LINK_ICON_LOADING_CLASS,
  DETAIL_LINK_CLASS,
};
