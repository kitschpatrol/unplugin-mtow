<!-- title -->

# @kitschpatrol/unplugin-mtow-playground

<!-- /title -->

<!-- short-description -->

**Local playground for evaluating unplugin-mtow.**

<!-- /short-description -->

Run `pnpm dev` from this directory to build the page and check it. The warning
threshold is low enough that the report always has warnings. Changes to the
plugin source build the page again.

To see a failure, add a file larger than 25 MiB to the `public` folder:

```sh
mkdir -p public && truncate -s 26M public/large.bin
```
