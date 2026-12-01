const { withProjectBuildGradle } = require('expo/config-plugins');
const marker = '// Zaykora: Stripe optional issuing dependency lint compatibility';
function patchStripeReleaseLint(contents) {
 if (contents.includes(marker)) return contents;
 // Stripe 0.81 / AGP 9 resolves the private Tap-and-Pay runtime artifact while linting.
 // We do not use Issuing push provisioning. Keep release lint and PaymentSheet enabled.
 return contents + '\n' + marker + '\n' + `subprojects { p ->
    if (p.name == "stripe_stripe-react-native") {
        p.dependencies.components.withModule("com.stripe:stripe-android-issuing-push-provisioning") { details ->
            details.allVariants {
                withDependencies { deps ->
                    deps.removeAll { it.group == "com.google.android.gms" && it.name == "play-services-tapandpay" }
                }
            }
        }
    }
}
`;
}
module.exports = config => withProjectBuildGradle(config, result => {
 if (result.modResults.language !== 'groovy') throw new Error('Stripe release lint compatibility requires Groovy build.gradle.');
 result.modResults.contents = patchStripeReleaseLint(result.modResults.contents);
 return result;
});
module.exports.patchStripeReleaseLint = patchStripeReleaseLint;
