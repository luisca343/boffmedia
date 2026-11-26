# Developing a feature in Boffmedia

- **Start with the closest shipped feature.** Trace its route, host layout, registry,
  translations, and data entry points. Reuse those pieces for the new feature. Web tool
  categories use `ToolShell` so the host can account for mobile navigation in its
  viewport height.
- **Retry the failed operation.** Keep draft form values, submitted inputs, and the
  last successful URL distinct. Retry with the submitted inputs or the failed map
  position. Release partially initialized resources before trying again. Test the
  visible retry action with a failure injected at the relevant boundary.
- **Check generated contracts at both ends.** Add API error entries under `codes` in
  the catalog, run `pnpm generate:error-codes`, and confirm the new entries appear
  in the API and shared outputs. Use the generated constants at call sites. Apply the
  same source-to-output check to other generators. Preserve the bytes of artifacts
  whose identity includes a content hash.
- **Compare complete collections in reference checks.** Match counts, identities, and
  significant values. Ignore order only when the order has no meaning. Exercise a
  missing item, an extra item, and a changed value when testing the comparison.
- **Verify through the normal entry point.** Open the feature through its hub or
  navigation in each affected host. For a viewport tool, exercise both wide and narrow
  layouts. Check the staged diff for whitespace and generated artifacts before commit.
