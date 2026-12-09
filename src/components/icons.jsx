// Legacy named icons. Each one is now the shared <Icon name> (src/ui/Icon.jsx), so the
// whole app uses one icon set. New code: import { Icon } from '../ui' and pass a name.
import { Icon } from '../ui/Icon.jsx';

export const ImageIcon = ({ size = 18, ...rest }) => <Icon name="image" size={size} {...rest} />;
export const ReplaceIcon = ({ size = 18, ...rest }) => <Icon name="replace" size={size} {...rest} />;
export const PauseIcon = ({ size = 18, ...rest }) => <Icon name="pause" size={size} {...rest} />;
export const RefreshIcon = ({ size = 18, ...rest }) => <Icon name="refresh" size={size} {...rest} />;
export const PlusIcon = ({ size = 18, ...rest }) => <Icon name="plus" size={size} {...rest} />;
export const MinusIcon = ({ size = 18, ...rest }) => <Icon name="minus" size={size} {...rest} />;
export const EyeIcon = ({ size = 18, ...rest }) => <Icon name="eye" size={size} {...rest} />;
export const TrashIcon = ({ size = 18, ...rest }) => <Icon name="trash" size={size} {...rest} />;
export const EditIcon = ({ size = 18, ...rest }) => <Icon name="edit" size={size} {...rest} />;
export const PlayIcon = ({ size = 18, ...rest }) => <Icon name="play" size={size} {...rest} />;
export const CheckIcon = ({ size = 18, ...rest }) => <Icon name="check" size={size} {...rest} />;
export const ChevronUpCircleIcon = ({ size = 18, ...rest }) => <Icon name="chevronUpCircle" size={size} {...rest} />;
export const ChevronDownCircleIcon = ({ size = 18, ...rest }) => <Icon name="chevronDownCircle" size={size} {...rest} />;
export const RightSquareIcon = ({ size = 18, ...rest }) => <Icon name="rightSquare" size={size} {...rest} />;
export const LeftSquareIcon = ({ size = 18, ...rest }) => <Icon name="leftSquare" size={size} {...rest} />;
export const CloseIcon = ({ size = 18, ...rest }) => <Icon name="close" size={size} {...rest} />;
export const ShareIcon = ({ size = 18, ...rest }) => <Icon name="share" size={size} {...rest} />;
export const SettingsIcon = ({ size = 18, ...rest }) => <Icon name="settings" size={size} {...rest} />;
