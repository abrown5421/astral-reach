// Every template version (AR-0064, 0093). Each galaxy renders with the version it pinned at
// creation; a version's templates are frozen once any galaxy uses it.

import { defineTemplateVersions } from '../template.js';
import { TEMPLATES_V1 } from './v1.js';

export const TEMPLATE_SOURCES: Readonly<Record<number, Readonly<Record<string, string>>>> = {
  1: TEMPLATES_V1,
};

export const TEMPLATES = defineTemplateVersions(TEMPLATE_SOURCES);
