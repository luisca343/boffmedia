import { configureCatalog } from "@boffmedia/ui"

import {
  catalogCategories,
  curseforgeProject,
  curseforgeProjects,
  curseforgeVersions,
  catalogProject,
  catalogProjectSummaries,
  catalogResolve,
  catalogSearch,
  catalogVersions,
  iconSrc,
  reportIconFailure,
} from "../runtime"

// Browsing starts on Modrinth. Linked projects use their own provider.
configureCatalog({
  search: (input) =>
    catalogSearch({
      query: input.query,
      gameVersion: input.gameVersion,
      loader: input.loader,
      projectType: input.projectType,
      sort: input.sort,
      category: input.category,
      page: input.page,
      pageSize: input.pageSize,
      includeFabricViaConnector: input.includeFabricViaConnector,
    }),
  categories: (_platform, projectType) => catalogCategories(projectType),
  project: (platform, projectId) => platform === "curseforge" ? curseforgeProject(projectId) : catalogProject(projectId),
  files: (platform, projectId, filters) => platform === "curseforge" ? curseforgeVersions(projectId, filters.gameVersion ?? "", filters.loader) :
    catalogVersions(projectId, { gameVersion: filters.gameVersion, loader: filters.loader }),
  projectSummaries: (platform, ids) => platform === "curseforge" ? curseforgeProjects(ids) : catalogProjectSummaries(ids),
  resolve: (source) => catalogResolve(source),
  // The webview's CSP will not load arbitrary remote art; icons.rs caches the
  // bytes and this hands back a data: URL for the cached copy.
  iconSrc: (url) => iconSrc(url),
  // The other half of the diagnosis: `iconSrc` succeeding only proves the file
  // was written, not that the webview will render it. This fires when the <img>
  // itself rejects the URL, which is the failure the disk cache cannot see.
  onIconRenderFailure: (attempted, remote) => reportIconFailure(attempted, remote),
})
