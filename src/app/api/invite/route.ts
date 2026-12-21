export async function GET() {
  return Response.json({ required: Boolean(process.env.INVITE_CODE) });
}
