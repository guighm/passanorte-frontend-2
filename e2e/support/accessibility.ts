import AxeBuilder from '@axe-core/playwright';
import {expect,type Page} from '@playwright/test';
export async function auditAccessibility(page:Page){
  const results=await new AxeBuilder({page}).exclude('nextjs-portal').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  expect(results.violations.map(item=>({id:item.id,impact:item.impact,nodes:item.nodes.map(node=>({target:node.target,summary:node.failureSummary}))}))).toEqual([]);
}
