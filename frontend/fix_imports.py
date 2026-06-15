import os
import re

directories = ['app', 'components', 'hooks']

link_pattern1 = re.compile(r"import\s+Link\s+from\s+['\"`]next/link['\"`];?")
link_pattern2 = re.compile(r"import\s+\{\s*Link\s*\}\s+from\s+['\"`]next/link['\"`];?")
router_pattern1 = re.compile(r"import\s+\{\s*useRouter\s*\}\s+from\s+['\"`]next/navigation['\"`];?")
router_pattern2 = re.compile(r"import\s+\{\s*useRouter,\s*usePathname\s*\}\s+from\s+['\"`]next/navigation['\"`];?")

for dir_name in directories:
    for root, dirs, files in os.walk(dir_name):
        for file in files:
            if file.endswith(('.ts', '.tsx')):
                filepath = os.path.join(root, file)
                with open(filepath, 'r') as f:
                    content = f.read()
                
                original_content = content
                content = link_pattern1.sub('import { Link } from "@/i18n/routing";', content)
                content = link_pattern2.sub('import { Link } from "@/i18n/routing";', content)
                content = router_pattern1.sub('import { useRouter } from "@/i18n/routing";', content)
                content = router_pattern2.sub('import { useRouter, usePathname } from "@/i18n/routing";', content)
                
                if content != original_content:
                    with open(filepath, 'w') as f:
                        f.write(content)
                    print(f'Fixed imports in {filepath}')
