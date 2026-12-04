// Retired cookie tunnel: never forward legacy requests.
function retired() { return Response.json({ error: { code: "retired_proxy", message: "Integração legada desativada." } }, { status: 410 }); }
export const GET = retired;
export const POST = retired;
export const PATCH = retired;
export const PUT = retired;
export const DELETE = retired;
