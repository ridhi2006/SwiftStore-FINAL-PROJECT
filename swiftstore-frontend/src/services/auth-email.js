
const EMAIL_CONFIG = {
    serviceId: "service_b43f5e4",
    templateId: "template_1coemwo",
    publicKey: "AVjok_FTce07UjDJ9h-aE"
};

let initialized = false;

export async function sendAuthEmail(user, actionType) {
    if (!window.emailjs) {
        throw new Error("EmailJS SDK not loaded");
    }

    if (!initialized) {
        window.emailjs.init({
            publicKey: EMAIL_CONFIG.publicKey,
            limitRate: {
                id: "swiftstore-auth-email",
                throttle: 2000
            }
        });

        initialized = true;
    }

    const isSignup = actionType === "signup";

    const params = {
        to_email: user.email,
        customer_name: user.name,
        action_type: isSignup
            ? "Account Created"
            : "Login Successful",
        message: isSignup
            ? "Your SwiftStore account has been created successfully. Welcome to SwiftStore!"
            : "A successful login to your SwiftStore account has occurred.",
        date_time: new Date().toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short"
        })
    };

    return window.emailjs.send(
        EMAIL_CONFIG.serviceId,
        EMAIL_CONFIG.templateId,
        params,
        { publicKey: EMAIL_CONFIG.publicKey }
    );
}
