This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy

Dev deploys happen automatically on every push to `development` via the GitHub Actions workflow in `.github/workflows/deploy-dev.yml`. The runner builds the dev Docker image, pushes it to `tesscontainerregistry0.azurecr.io/tessfe:latest` and `:dev-<sha>`, and restarts the `tess-b2bFrontend-30011-dev` App Service. Auth is OIDC against the `github-tess-fe-dev-deploy` Azure AD service principal — no stored secrets.

Prod deploys are triggered by merging `development` into `main` and running `./build-prod.sh <version>` locally (see the script for the manual release steps).

To deploy dev manually without a push, run `./build-dev.sh` or use the **Actions → Deploy to dev → Run workflow** button on GitHub.
