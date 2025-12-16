export const CONTRACTS = {
  LUSD: (process.env.NEXT_PUBLIC_LUSD_ADDRESS ?? "").toLowerCase(),
  ORACLE: (process.env.NEXT_PUBLIC_ORACLE_ADDRESS ?? "").toLowerCase(),
  PERP: (process.env.NEXT_PUBLIC_PERP_ADDRESS ?? "").toLowerCase(),
};

export const CONFIG = {
  oracleDecimals: Number(process.env.NEXT_PUBLIC_ORACLE_DECIMALS ?? 8),
  aprDisplay: Number(process.env.NEXT_PUBLIC_LUSD_APR ?? 10),
  fundingIntervalSeconds: Number(process.env.NEXT_PUBLIC_FUNDING_INTERVAL ?? 60),
};

export const USD_DECIMALS = 18;
