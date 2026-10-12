# Bằng chứng audit 13/10/2026

Audit-only trên target worktree. `preservation.json` xác nhận389sourcefiles unchanged và Git state nguyên vẹn ngoài docs/audits. Source/architecture/security notes do reviewers phối hợp viết; root tổng hợp trong2reports.

- `frontend-tests.txt`, `indexer-tests.txt`, `foundry-tests.txt`, `typecheck.txt`, `build.txt`, `public-runtime.txt`: fresh baselines. Build output ở/tmp, không overwrite dist. Foundry chỉlocaltests, khôngbroadcast.
- `browser-routes.json`:20URL×2themes, WCAG-tag axe4.14; `canonical-projects.json`:2canonical detail bổ sung. `responsive.json`:4routes×7widths×2themes.
- `storage-recovery.json` và screenshots: browser-only storage fixtures denied/null; không thay user browser/profile thật.
- `navigation/browser.json`: native history/scroll/disclosure/filters/modal/reduced motion smoke. External origins blocked cho run này; không proof liveIPFS.
- `interactions.json`:3EvidenceHubcases×2themes, primary URL mapping/focus/axe;14wallet panel bounds; chưamở articlesbênngoài đểverifyavailability.
- `performance.json`:3normal+3CPU4x/networkslow cold runs; `performance-attribution.json`:1slow run shift sources. Nofield/trueINPmeasurement.
- `bundle-audit.json`:80files, raw/gzip and limited redacted pattern scan; không keysread hoặc guaranteeabsenceeverysecret.
- `dependency-audit.json`:read-only lock advisories; exit1 nghĩa advisoryfound, không installupdate.
- `build-comparison.json`:freshbuild80filesmatch existingdist. `preview-build-comparison.json`:public entry/Home/Journey/Evidence JS hashes compare freshbuild bằngsame-origin browserGET. InitialPythonHTTPclient trả403; dùng browser thường đang đọcPreview, không bypassauth/attack.

Scripts trong `scripts/` là copies audit-only, hardcode worktree paths và installed Playwright module/LD_LIBRARY_PATH của môi trường này. Muốn tái lập nơi khác: cập nhật paths/output folder trong bảncopy, cung cấpPlaywrightChromium/axe4.14, targetownPreview; giữnofinancialwrites. Không scripts nào được thêm vào frontend/scripts. Scriptnavigation copy từ script hiện hữu, đổioutput và chỉchoownorigin; externalblocked. Không dùng kết quả Chromium đểkhẳng địnhSafari.

Screenshots chỉminh họa sampled states; khôngfullvisualregressioncertification. NoWebKit/realdevice/VoiceOver/manualzoom/fullformsigning; xem limitations trongreport.
