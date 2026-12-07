const { withDangerousMod, withPodfileProperties } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const MARKER_START = "# >>> medtime xcode27 fixes";
const MARKER_END = "# <<< medtime xcode27 fixes";

// Injected into Podfile post_install. Keep as plain string so Ruby #{...} is not
// interpreted by JavaScript template literals.
const POD_FIX_RUBY = [
  `    ${MARKER_START}`,
  "    # Xcode 27+: force iOS 15.1+ on every pod + xcconfig, and fix fmt consteval.",
  "    deployment_target = podfile_properties['ios.deploymentTarget'] || '15.1'",
  "    installer.pods_project.targets.each do |target|",
  "      target.build_configurations.each do |config|",
  "        config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = deployment_target",
  "      end",
  "    end",
  "",
  "    Dir.glob(File.join(__dir__, 'Pods', 'Target Support Files', '**', '*.xcconfig')).each do |xcconfig|",
  "      text = File.read(xcconfig)",
  "      updated = text.gsub(",
  "        /^IPHONEOS_DEPLOYMENT_TARGET = .*$/,",
  '        "IPHONEOS_DEPLOYMENT_TARGET = #{deployment_target}"',
  "      )",
  "      unless updated.include?('IPHONEOS_DEPLOYMENT_TARGET')",
  '        updated = "#{updated.rstrip}\\nIPHONEOS_DEPLOYMENT_TARGET = #{deployment_target}\\n"',
  "      end",
  "      File.write(xcconfig, updated) if updated != text",
  "    end",
  "",
  "    installer.pods_project.targets.each do |target|",
  "      next unless target.name == 'fmt'",
  "      target.build_configurations.each do |config|",
  "        config.build_settings['CLANG_CXX_LANGUAGE_STANDARD'] = 'c++17'",
  "      end",
  "    end",
  "",
  "    fmt_base = File.join(__dir__, 'Pods', 'fmt', 'include', 'fmt', 'base.h')",
  "    if File.exist?(fmt_base)",
  "      File.chmod(0644, fmt_base)",
  "      contents = File.read(fmt_base)",
  "      patched = contents.gsub(",
  "        /#elif defined\\(__apple_build_version__\\) && __apple_build_version__ < 14000029L/,",
  "        '#elif defined(__apple_build_version__)'",
  "      )",
  "      if patched != contents",
  "        File.write(fmt_base, patched)",
  "        Pod::UI.puts '[MedTime] Patched fmt/base.h for Xcode 26+/27 consteval compatibility'",
  "      end",
  "    end",
  "",
  "    ['fmt.debug.xcconfig', 'fmt.release.xcconfig'].each do |xcconfig_name|",
  "      xcconfig = File.join(__dir__, 'Pods', 'Target Support Files', 'fmt', xcconfig_name)",
  "      next unless File.exist?(xcconfig)",
  "      text = File.read(xcconfig)",
  "      updated = text.gsub(/CLANG_CXX_LANGUAGE_STANDARD = .*/, 'CLANG_CXX_LANGUAGE_STANDARD = c++17')",
  "      File.write(xcconfig, updated) if updated != text",
  "    end",
  "",
  "    installer.target_installation_results.pod_target_installation_results",
  "      .each do |pod_name, target_installation_result|",
  "      target_installation_result.resource_bundle_targets.each do |resource_bundle_target|",
  "        resource_bundle_target.build_configurations.each do |config|",
  "          config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = deployment_target",
  "        end",
  "      end",
  "    end",
  `    ${MARKER_END}`,
].join("\n");

function injectPodFixes(podfileContents) {
  if (podfileContents.includes(MARKER_START)) {
    return podfileContents;
  }

  const anchor =
    /react_native_post_install\(\s*installer,\s*config\[:reactNativePath\],[\s\S]*?\)\s*\n/;
  if (!anchor.test(podfileContents)) {
    throw new Error(
      "withXcode27PodFixes: could not find react_native_post_install in Podfile. Expo template may have changed."
    );
  }

  return podfileContents.replace(anchor, (match) => `${match}${POD_FIX_RUBY}\n`);
}

function withXcodeEnvFallback(config) {
  return withDangerousMod(config, [
    "ios",
    async (cfg) => {
      const envPath = path.join(cfg.modRequest.platformProjectRoot, ".xcode.env");
      if (!fs.existsSync(envPath)) {
        return cfg;
      }
      let contents = fs.readFileSync(envPath, "utf8");
      if (!contents.includes("medtime nvm node")) {
        contents += `
# medtime nvm node — prefer nvm when available (avoids stale Homebrew Cellar paths).
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
export NODE_BINARY=$(command -v node)
`;
        fs.writeFileSync(envPath, contents);
      }
      return cfg;
    },
  ]);
}

module.exports = function withXcode27PodFixes(config) {
  config = withPodfileProperties(config, (mod) => {
    mod.modResults["ios.deploymentTarget"] = "15.1";
    return mod;
  });

  config = withDangerousMod(config, [
    "ios",
    async (cfg) => {
      const podfilePath = path.join(cfg.modRequest.platformProjectRoot, "Podfile");
      const contents = fs.readFileSync(podfilePath, "utf8");
      fs.writeFileSync(podfilePath, injectPodFixes(contents));
      return cfg;
    },
  ]);

  return withXcodeEnvFallback(config);
};

module.exports.injectPodFixes = injectPodFixes;
