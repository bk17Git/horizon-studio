struct EntryPointParams_std140_0
{
    @align(16) brightness_0 : f32,
    @align(4) contrast_0 : f32,
    @align(8) saturation_0 : f32,
};

@binding(0) @group(0) var<uniform> entryPointParams_0 : EntryPointParams_std140_0;
@binding(1) @group(0) var entryPointParams_original_0 : texture_2d<f32>;

@binding(2) @group(0) var entryPointParams_output_0 : texture_storage_2d<rgba16float, write>;

fn is_outside_texture_0( gid_0 : vec2<u32>,  original_0 : texture_2d<f32>) -> bool
{
    var w_0 : f32;
    var h_0 : f32;
    {var dim = textureDimensions((original_0));((w_0)) = f32(dim.x);((h_0)) = f32(dim.y);};
    var _S1 : bool;
    if(f32(gid_0.x) >= w_0)
    {
        _S1 = true;
    }
    else
    {
        _S1 = f32(gid_0.y) >= h_0;
    }
    return _S1;
}

fn unpremultiplied_0( color_0 : vec4<f32>) -> vec3<f32>
{
    var _S2 : f32 = color_0.w;
    var _S3 : vec3<f32>;
    if(_S2 > 0.0f)
    {
        _S3 = color_0.xyz / vec3<f32>(_S2);
    }
    else
    {
        _S3 = vec3<f32>(0.0f);
    }
    return _S3;
}

fn srgb_to_linear_0( encoded_0 : vec3<f32>) -> vec3<f32>
{
    var magnitude_0 : vec3<f32> = abs(encoded_0);
    return vec3<f32>((vec3<i32>(sign((encoded_0))))) * select(pow((magnitude_0 + vec3<f32>(0.05499999970197678f)) / vec3<f32>(1.0549999475479126f), vec3<f32>(2.40000009536743164f)), magnitude_0 / vec3<f32>(12.92000007629394531f), magnitude_0 <= vec3<f32>(0.04044999927282333f));
}

fn linear_to_srgb_0( linear_0 : vec3<f32>) -> vec3<f32>
{
    var magnitude_1 : vec3<f32> = abs(linear_0);
    return vec3<f32>((vec3<i32>(sign((linear_0))))) * select(vec3<f32>(1.0549999475479126f) * pow(magnitude_1, vec3<f32>(0.4166666567325592f)) - vec3<f32>(0.05499999970197678f), magnitude_1 * vec3<f32>(12.92000007629394531f), magnitude_1 <= vec3<f32>(0.00313080009073019f));
}

@compute
@workgroup_size(16, 16, 1)
fn color_controls(@builtin(global_invocation_id) gid_1 : vec3<u32>)
{
    var gid_2 : vec2<u32> = gid_1.xy;
    if(is_outside_texture_0(gid_2, entryPointParams_original_0))
    {
        return;
    }
    var _S4 : vec3<i32> = vec3<i32>(vec3<u32>(gid_2, u32(0)));
    var _S5 : vec4<f32> = (textureLoad((entryPointParams_original_0), ((_S4)).xy, ((_S4)).z));
    var _S6 : vec3<f32> = vec3<f32>(0.5f);
    var brightened_0 : vec3<f32> = (srgb_to_linear_0(unpremultiplied_0(_S5)) - _S6) * vec3<f32>(entryPointParams_0.contrast_0) + _S6 + vec3<f32>(entryPointParams_0.brightness_0);
    var _S7 : f32 = _S5.w;
    textureStore((entryPointParams_output_0), (gid_2), (vec4<f32>(vec3<f32>(_S7) * linear_to_srgb_0(mix(vec3<f32>(dot(brightened_0, vec3<f32>(0.21250000596046448f, 0.71539998054504395f, 0.07209999859333038f))), brightened_0, vec3<f32>(entryPointParams_0.saturation_0))), _S7)));
    return;
}

