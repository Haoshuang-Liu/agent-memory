import type { DisclosurePage } from '../../../src/user/disclosures.js';
export let publicPages: DisclosurePage[] = [];
export function setCitationPages(pages:DisclosurePage[]){ publicPages=pages; }
