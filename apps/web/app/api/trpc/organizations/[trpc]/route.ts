export const GET = async (req: any, res: any) => {
  res.status(200).json({ ok: true, method: req.method });
};

export const POST = GET;
